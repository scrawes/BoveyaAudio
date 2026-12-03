// "pro.gate.holdMs" gibi yollarla iç içe ayarları okur ve değişmez biçimde günceller
export const getIn = (obj: any, path: string): any => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);

export const setIn = <T,>(obj: T, path: string, value: unknown): T => {
  const keys = path.split(".");
  const rec = (o: any, i: number): any => {
    const copy = Array.isArray(o) ? [...o] : { ...o };
    copy[keys[i]] = i === keys.length - 1 ? value : rec(o?.[keys[i]] ?? {}, i + 1);
    return copy;
  };
  return rec(obj, 0);
};
