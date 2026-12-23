export function printEstimate(pages:string,copies:string,rate:string,extra:string,duplex:boolean){
  if(![pages,copies].every(x=>/^\d{1,5}$/.test(x)&&Number(x)>0) ||
    ![rate,extra].every(x=>/^\d{1,5}(\.\d{1,2})?$/.test(x)))return null;
  const sides=Number(pages)*Number(copies);
  const sheets=(duplex?Math.ceil(Number(pages)/2):Number(pages))*Number(copies);
  const paise=sides*Math.round(Number(rate)*100)+Math.round(Number(extra)*100);
  return Number.isSafeInteger(paise)?{sides,sheets,total:paise/100}:null;
}
