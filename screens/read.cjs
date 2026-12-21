'use strict';
/* Чтение скриншота раздачи через Claude: картинка → структура для replay.js.
   Ключ вводит пользователь (хранится зашифрованным в настройках), в программе ключа нет.
   Читает Haiku (≈0,2 цента за скриншот; на 6 раздачах ходы, суммы и стеки верны, ошибка — масть карты с загнутым углом, 21.12.2026). Если движок нашёл расхождения — второй раз, с перечнем
   ошибок; берётся вариант, где их меньше. Opus (≈5 центов) — только по кнопке «Прочитать заново», когда замечания остались. */
const Anthropic = require('@anthropic-ai/sdk');
const Replay = require('./replay.js');
const { fromText, tileIssues } = require('./textform.cjs');
const HAIKU = 'claude-haiku-5-5', OPUS = 'claude-opus-5-5';
const PRICE = { [HAIKU]: [0.10, 0.50], [OPUS]: [4, 20] };   // $ за 1 млн токенов: вход, выход
const POS = ['UTG', 'UTG1', 'UTG2', 'MP', 'MP1', 'MP2', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
const nul = t => ({ type: [t, 'null'] });
const obj = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false });
const arr = items => ({ type: 'array', items });
const pos = { type: 'string', enum: POS };
const SCHEMA = obj({
  readable: { type: 'boolean' }, layout: { type: 'string', enum: ['table', 'text'] }, title: { type: 'string' }, unit: { type: 'string', enum: ['bb', 'chips'] },
  sb: { type: 'number' }, bb: { type: 'number' }, ante: { type: 'number' }, bbChips: nul('number'),
  bountyCur: { type: 'string' },
  players: arr(obj({ name: { type: 'string' }, pos, stack: nul('number'), bounty: nul('number'), cards: arr({ type: 'string' }), hero: { type: 'boolean' } })),
  streets: arr(obj({ pot: nul('number'), acts: arr(obj({ pos: { type: 'string', enum: [...POS, '?'] }, a: { type: 'string', enum: ['fold', 'folds', 'check', 'call', 'bet', 'raise'] }, v: nul('number'), ai: { type: 'boolean' } })), cards: arr({ type: 'string' }) })),
  board: arr({ type: 'string' }),
  shown: arr(obj({ pos, cards: arr({ type: 'string' }) })),
  win: arr(obj({ pos, v: { type: 'number' } })),
});
const PROMPT = `You transcribe a poker hand-history screenshot into JSON. There are two layouts. Set layout to "table" for a picture of a table with columns of actions, and to "text" for a list of players followed by sections with the actions written as sentences.

LAYOUT "table". The top part shows the table, the bottom part lists the actions in columns: blinds and antes, preflop, flop, turn, river. The interface is usually Russian: Фолд = fold, Чек = check, Колл = call, Ставка = bet, Рейз = raise, Олл-ин = all-in, МБ = small blind, ББ = big blind, Все анте = all antes together, Выигрыш = win.

- readable: false if the image is not a hand history with a list of actions; then leave the arrays empty.
- title: the tournament name from the header, without the tournament number.
- unit: "bb" if the amounts are written in BB, otherwise "chips". Copy every amount as printed; "12,753" is 12753 and "0.5 BB" is 0.5.
- ante: the number printed for all antes together ("Все анте 480" is 480); do not divide it by the number of players.
- bbChips: only when unit is "bb": the size of the big blind in chips, if the screenshot prints it (for example a level "250/500" gives 500). Otherwise null. Never guess it, and never take it from the buy-in, the tournament name or the tournament number.
- players: everyone at the table, clockwise as seen on the screen, starting with the hero, who sits at the bottom centre. Skip empty seats. stack is the number under the name on the table. bounty: the amount in the label with a currency sign above that player's avatar ("$12.5" is 12.5, "€3" is 3); null if the player has no such label. The number in a badge beside it is a statistic; ignore it.
- bountyCur: the currency sign of the bounty labels ("$", "€"…); empty if there are no bounty labels.
- pos: the position badge in the action columns (UTG, UTG1, MP, MP1, CO, BTN, SB, BB). The hero's own actions are yellow bubbles on the right side of a column, without a name or badge; work out the hero's position from the seat order and the dealer button "D".
- cards: rank then suit letter, for example "Kd", "Th", "6s"; ten is "T". Give cards only where they are face up; otherwise an empty array. Read each suit from its symbol, not only from its colour.
- streets: exactly four, preflop to river; leave their cards empty. pot is the number under the column heading. acts are all actions top to bottom, hero included. v is the printed amount, null for fold and check. ai is true when "Олл-ин" is attached to that action. Skip time-bank cards ("10s") and cards shown at showdown: they are not actions.
- board: all community cards left to right, including cards with a folded corner.
- shown: every player whose two cards are face up at the end of the hand (showdown), with those cards; empty if there was no showdown.
- win: who wins and how much.

LAYOUT "text". The same JSON, but read it this way (the interface is usually Russian: фолд = fold, чек = check, колл = call, бет = bet, рейз до = raise to, алл-ин = all-in, Префлоп / Флоп / Турн / Ривер = the four streets, Результат / Шоудаун = result / showdown):
- readable is true. title: empty. unit: "bb". bbChips: null. bounty: null for every player. bountyCur: empty.
- sb and bb: the blinds in chips from the heading, "150/300" gives sb 150 and bb 300. ante: 0.
- players: every row of the list, top to bottom. pos is the first column. stack is the white number in chips, not the "bb" value next to it. Ignore the last column such as 39/23. The hero is the row marked "(Герой", in green; write the name without that mark.
- streets: exactly four. pot is the number after the comma under the street name ("8 игроков, 2.7" gives 2.7); null if the street is absent. A street can have cards and no actions.
- acts: in the written order. Find the player's name in the list and give that row's pos. "рейз до 2 bb" is a raise with v 2, "бет 1.9 bb" a bet with v 1.9, "колл 1 bb" a call with v 1. ai is true when "алл-ин" follows that action.
- Folds are written as a count without names: "4 фолда" is one act {pos: "?", a: "folds", v: 4, ai: false}, "1 фолд" is the same with v 1. Keep each group in its place and do not work out who folded.
- cards: the tiles have no suit symbol, so write rank, a space and the background colour of the tile: "T blue", "4 grey", "J red", "9 green". Look at each tile separately. Never write a suit letter in this layout.
- The two tiles beside the preflop heading are the hero's cards: put them in the hero's row, always. 
- shown: if there is a section "Шоудаун", one entry for every player in it, winners and losers: pos from the list, and the two tiles beside the name. Otherwise empty.
- streets.cards: for the flop, turn and river, copy all the tiles beside that street's heading (3, 4 and 5 of them), read anew for every street. Empty for preflop.
- board: empty.
- win: only players with "Выиграл"; v is the number printed after it. Skip "Проиграл".`;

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
const heroFirst = r => { const h = r.players.findIndex(p => p.hero); if (h > 0) r.players.push(...r.players.splice(0, h)); return r; };
function tidy(r) {
  for (const x of r.shown || []) { const p = r.players.find(q => q.pos === x.pos); if (p && !p.hero && x.cards.length === 2 && (p.cards || []).length !== 2) p.cards = x.cards; }
  delete r.shown;
  if (r.layout === 'text') { const extra = tileIssues(r), q = heroFirst(fromText(r)); return { r: q, extra }; }
  delete r.layout; r.streets.forEach(s => { delete s.cards; });
  const pot = num(r.streets?.[0]?.pot), n = r.players.length, base = num(r.sb) + num(r.bb), tol = r.unit === 'bb' ? 0.11 : 2;
  if (pot && r.ante && Math.abs(base + r.ante - pot) > tol && Math.abs(base + r.ante * n - pot) <= tol) r.ante = Math.round(r.ante * n * 100) / 100;
  return { r: heroFirst(r), extra: [] };
}
/* что движок не замечает: не прочитаны свои карты или карты победителя на вскрытии. Только повод перечитать, не замечание для пользователя */
function check(a) {
  const { r, extra } = tidy(a.r), x = Replay.run(r); a.r = r;
  const two = p => p && (p.cards || []).length === 2, miss = [];
  if (!two(r.players.find(p => p.hero))) miss.push('Не прочитаны карты героя');
  if (x.frames.at(-1)?.open) for (const w of r.win) if (!two(r.players.find(p => p.pos === w.pos))) miss.push('Не прочитаны карты победителя на вскрытии: ' + w.pos);
  a.bad = [...x.issues, ...extra]; a.why = [...a.bad, ...miss];
  return a;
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
    check(a);
    if (a.why.length && !opt.precise) {
      const b = await once(client, img, media, model, 'medium', '\n\nAn earlier transcription did not add up. The checks said (in Russian):\n- ' + a.why.join('\n- ') + '\nRead the image again carefully, and report what is printed even if it does not add up.').catch(() => null);
      if (b) usd += b.usd;
      if (b && good(b.r)) { check(b); if (b.why.length < a.why.length) a = b; }
    }
    return { replay: a.r, issues: a.bad, usd };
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
