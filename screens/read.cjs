'use strict';
/* Чтение скриншота раздачи через Claude: картинка → структура для replay.js.
   Ключ вводит пользователь (хранится зашифрованным в настройках), в программе ключа нет.
   Читает Haiku (≈0,2 цента за скриншот; на 6 раздачах ходы, суммы и стеки верны, ошибка — масть карты с загнутым углом, 21.12.2026). Если движок нашёл расхождения — второй раз, с перечнем
   ошибок; берётся вариант, где их меньше. Opus (≈5 центов) — только по кнопке «Прочитать заново», когда замечания остались. */
const Anthropic = require('@anthropic-ai/sdk');
const Replay = require('./replay.js');
const HAIKU = 'claude-haiku-5-5', OPUS = 'claude-opus-5-5';
const PRICE = { [HAIKU]: [0.10, 0.50], [OPUS]: [4, 20] };   // $ за 1 млн токенов: вход, выход
const POS = ['UTG', 'UTG1', 'UTG2', 'MP', 'MP1', 'MP2', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
const nul = t => ({ type: [t, 'null'] });
const obj = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false });
const arr = items => ({ type: 'array', items });
const pos = { type: 'string', enum: POS };
const SCHEMA = obj({
  readable: { type: 'boolean' }, title: { type: 'string' }, unit: { type: 'string', enum: ['bb', 'chips'] },
  sb: { type: 'number' }, bb: { type: 'number' }, ante: { type: 'number' }, bbChips: nul('number'),
  players: arr(obj({ name: { type: 'string' }, pos, stack: nul('number'), cards: arr({ type: 'string' }), hero: { type: 'boolean' } })),
  streets: arr(obj({ pot: nul('number'), acts: arr(obj({ pos, a: { type: 'string', enum: ['fold', 'check', 'call', 'bet', 'raise'] }, v: nul('number'), ai: { type: 'boolean' } })) })),
  board: arr({ type: 'string' }),
  win: arr(obj({ pos, v: { type: 'number' } })),
});
const PROMPT = `You transcribe a poker hand-history screenshot into JSON. The top part shows the table, the bottom part lists the actions in columns: blinds and antes, preflop, flop, turn, river. The interface is usually Russian: Фолд = fold, Чек = check, Колл = call, Ставка = bet, Рейз = raise, Олл-ин = all-in, МБ = small blind, ББ = big blind, Все анте = all antes together, Выигрыш = win.

- readable: false if the image is not a hand history with a list of actions; then leave the arrays empty.
- title: the tournament name from the header, without the tournament number.
- unit: "bb" if the amounts are written in BB, otherwise "chips". Copy every amount as printed; "12,753" is 12753 and "0.5 BB" is 0.5.
- ante: the number printed for all antes together ("Все анте 480" is 480); do not divide it by the number of players.
- bbChips: only when unit is "bb": the size of the big blind in chips, if the screenshot prints it (for example a level "250/500" gives 500). Otherwise null. Never guess it, and never take it from the buy-in, the tournament name or the tournament number.
- players: everyone at the table, clockwise as seen on the screen, starting with the hero, who sits at the bottom centre. Skip empty seats. stack is the number under the name on the table. Labels above an avatar with a currency sign are bounties, and the number in a badge beside it is a statistic; ignore both.
- pos: the position badge in the action columns (UTG, UTG1, MP, MP1, CO, BTN, SB, BB). The hero's own actions are yellow bubbles on the right side of a column, without a name or badge; work out the hero's position from the seat order and the dealer button "D".
- cards: rank then suit letter, for example "Kd", "Th", "6s"; ten is "T". Give cards only where they are face up; otherwise an empty array. Read each suit from its symbol, not only from its colour.
- streets: exactly four, preflop to river. pot is the number under the column heading. acts are all actions top to bottom, hero included. v is the printed amount, null for fold and check. ai is true when "Олл-ин" is attached to that action. Skip time-bank cards ("10s") and cards shown at showdown: they are not actions.
- board: all community cards left to right, including cards with a folded corner.
- win: who wins and how much.`;

const kind = b => b[0] === 0x89 ? 'image/png' : b[0] === 0xff ? 'image/jpeg' : b.slice(0, 3).toString() === 'GIF' ? 'image/gif'
  : b.slice(8, 12).toString() === 'WEBP' ? 'image/webp' : null;

async function once(client, img, media, model, effort, extra) {
  const content = [{ type: 'image', source: { type: 'base64', media_type: media, data: img.toString('base64') } },
    { type: 'text', text: 'Transcribe this hand.' + (extra || '') }];
  const res = await client.beta.messages.create({
    model, max_tokens: 16000, ...(model === OPUS ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
    system: PROMPT, output_config: { effort, format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content }],
  });
  const usd = (num(res.usage?.input_tokens) * PRICE[model][0] + num(res.usage?.output_tokens) * PRICE[model][1]) / 1e6;
  if (res.stop_reason === 'refusal') throw say('Claude отказался читать этот скриншот');
  if (res.stop_reason === 'max_tokens') throw say('Скриншот слишком большой — не дочитан');
  const t = res.content.find(b => b.type === 'text');
  let r; try { r = JSON.parse(t.text); } catch { throw say('Claude ответил не по форме — попробуйте ещё раз'); }
  return { r, usd, usage: res.usage };
}
const num = v => +v || 0;
const say = (msg, code) => Object.assign(new Error(msg), { say: msg, code });

/* модель иногда пишет анте одного игрока вместо общего — видно по банку префлопа */
function fixAnte(r) {
  const pot = num(r.streets?.[0]?.pot), n = r.players.length, base = num(r.sb) + num(r.bb), tol = r.unit === 'bb' ? 0.11 : 2;
  if (pot && r.ante && Math.abs(base + r.ante - pot) > tol && Math.abs(base + r.ante * n - pot) <= tol) r.ante = Math.round(r.ante * n * 100) / 100;
  return r;
}
async function read(img, key, opt = {}) {
  const media = kind(img);
  if (!media) throw say('Такой формат картинки не читается — нужен PNG, JPG или WEBP');
  const client = new Anthropic({ apiKey: key, timeout: 120000, maxRetries: 1, ...(opt.baseURL ? { baseURL: opt.baseURL } : {}) });
  const model = opt.precise ? OPUS : HAIKU;
  try {
    const good = r => r.readable && r.players.length > 1;
    let a = await once(client, img, media, model, 'low'), usd = a.usd;
    if (!good(a.r)) throw say('На скриншоте нет истории раздачи со списком ходов');
    let bad = Replay.run(fixAnte(a.r)).issues;
    if (bad.length && !opt.precise) {
      const b = await once(client, img, media, model, 'medium', '\n\nAn earlier transcription did not add up. The checks said (in Russian):\n- ' + bad.join('\n- ') + '\nRead the image again carefully, and report what is printed even if it does not add up.').catch(() => null);
      if (b) usd += b.usd;
      if (b && good(b.r)) { const bb = Replay.run(fixAnte(b.r)).issues; if (bb.length < bad.length) { a = b; bad = bb; } }
    }
    return { replay: a.r, issues: bad, usd };
  } catch (e) {
    if (e.say) throw e;
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw say('Ключ Claude не подошёл', 'key');
    if (e instanceof Anthropic.RateLimitError) throw say('Слишком много запросов к Claude — подождите минуту');
    if (e instanceof Anthropic.APIConnectionError) throw say('Нет связи с Claude — проверьте интернет');
    if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message)) throw say('На счёте Claude закончились деньги');
    if (e instanceof Anthropic.APIError) throw say('Claude не смог ответить (ошибка ' + (e.status || '?') + ') — попробуйте позже');
    throw e;
  }
}
module.exports = { read, once, kind, HAIKU, OPUS, Anthropic };
