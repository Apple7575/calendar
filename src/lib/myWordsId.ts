/** BL-91: words the user adds by hand live in their own deck, separate from every published deck (N3, N2…). */
export const MY_DECK_ID = 'pc-mine:my-words';
export const MY_DECK_NAME = '내가 추가한 단어';
/** Word ids start with their deck id, so this needs no lookup. Own words get no word reward and are outside the daily plan. */
export const isMyWordId = (id: string) => id.startsWith(`${MY_DECK_ID}:`);
