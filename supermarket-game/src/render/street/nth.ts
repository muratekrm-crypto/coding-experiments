/** What stands at this place of a list. For places that are known to be there: they come from counting the list itself. */
export function nth<T>(list: ArrayLike<T>, place: number): T {
  return list[place] as T;
}
