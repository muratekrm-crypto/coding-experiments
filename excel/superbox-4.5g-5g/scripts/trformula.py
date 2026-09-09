"""Convert an Excel en-US formula string to the way Turkish Excel displays it."""
import re
TR = {
 'IF':'EĞER','ISNUMBER':'ESAYIYSA','SEARCH':'MBUL','FIND':'BUL','IFERROR':'EĞERHATA','ISERROR':'EHATALIYSA','ISERR':'EHATA',
 'COUNTIF':'EĞERSAY','COUNTIFS':'ÇOKEĞERSAY','IFS':'ÇOKEĞER','SWITCH':'İLKEŞLEŞEN','LOOKUP':'ARA','VLOOKUP':'DÜŞEYARA',
 'INDEX':'İNDİS','MATCH':'KAÇINCI','SUMPRODUCT':'TOPLA.ÇARPIM','LEN':'UZUNLUK','SUBSTITUTE':'YERİNEKOY','CHOOSE':'ELEMAN',
 'MID':'PARÇAAL','LEFT':'SOLDAN','RIGHT':'SAĞDAN','TRUE':'DOĞRU','FALSE':'YANLIŞ','AND':'VE','OR':'YADA','NOT':'DEĞİL',
 'EXACT':'ÖZDEŞ','TRIM':'KIRP','UPPER':'BÜYÜKHARF','LOWER':'KÜÇÜKHARF','SUM':'TOPLA','COUNT':'BAĞ_DEĞ_SAY','COUNTA':'BAĞ_DEĞ_DOLU_SAY',
 'COUNTBLANK':'BOŞLUKSAY','ROWS':'SATIRSAY','TEXT':'METNEÇEVİR','VALUE':'SAYIYAÇEVİR','ISTEXT':'EMETİNSE','ISBLANK':'EBOŞSA',
 'N':'S','T':'M','NA':'YOKSAY','ISNA':'EYOKSA','SUMIF':'ETOPLA','MAX':'MAK','MIN':'MİN','ABS':'MUTLAK','SIGN':'İŞARET',
 'REPT':'YİNELE','CONCATENATE':'BİRLEŞTİR','CONCAT':'ARALIKBİRLEŞTİR','TEXTJOIN':'METİNBİRLEŞTİR','LET':'LET','XLOOKUP':'ÇAPRAZARA',
 'TEXTBEFORE':'METİNÖNCESİ','TEXTAFTER':'METİNSONRASI','REGEXTEST':'REGEXTEST','FILTER':'FİLTRE','MAP':'MAP','LAMBDA':'LAMBDA','BYROW':'BYROW',
 'HLOOKUP':'YATAYARA','OFFSET':'KAYDIR','INDIRECT':'DOLAYLI','ROW':'SATIR','COLUMN':'SÜTUN','MOD':'MOD','INT':'TAMSAYI','ROUND':'YUVARLA',
 'CODE':'KOD','CHAR':'DAMGA','CLEAN':'TEMİZ','PROPER':'YAZIM.DÜZENİ','REPLACE':'DEĞİŞTİR','SEARCHB':'MBULB','FINDB':'BULB','NUMBERVALUE':'SAYIDEĞERİ',
 'IFNA':'EĞERYOKSA','MAXIFS':'ÇOKEĞERMAK','MINIFS':'ÇOKEĞERMİN','SUMIFS':'ÇOKETOPLA','AGGREGATE':'TOPLAMA','SMALL':'KÜÇÜK','LARGE':'BÜYÜK',
 'AGGREGATE':'TOPLAMA','ISNONTEXT':'EMETİNDEĞİLSE','ISLOGICAL':'EMANTIKSALSA','ISEVEN':'ÇİFTMİ','ISODD':'TEKMİ','TYPE':'TÜR','ERROR.TYPE':'HATA.TİPİ',
}
ARRAY_COL_SEP = '\\'   # Turkish Excel: column separator inside {...} (set from verified source)
ARRAY_ROW_SEP = ';'

def to_turkish(formula, names=None, col_sep=None, row_sep=None):
    names = names or TR
    col_sep = ARRAY_COL_SEP if col_sep is None else col_sep
    row_sep = ARRAY_ROW_SEP if row_sep is None else row_sep
    out=[]; i=0; n=len(formula); in_str=False; brace=0
    while i<n:
        ch=formula[i]
        if in_str:
            out.append(ch)
            if ch=='"':
                if i+1<n and formula[i+1]=='"': out.append('"'); i+=2; continue
                in_str=False
            i+=1; continue
        if ch=='"': in_str=True; out.append(ch); i+=1; continue
        if ch=='{': brace+=1; out.append(ch); i+=1; continue
        if ch=='}': brace-=1; out.append(ch); i+=1; continue
        if ch==',': out.append(col_sep if brace>0 else ';'); i+=1; continue
        if ch==';' and brace>0: out.append(row_sep); i+=1; continue
        m=re.match(r'(_xlfn\.|_xlws\.)?([A-Z][A-Z0-9\.]*)', formula[i:])
        if m and (m.end()==n-i or formula[i+m.end()] not in "!$0-9" ):
            # identifier: function name or TRUE/FALSE. Skip if it's a sheet name (followed by !) or a cell ref like A1 handled by lookahead
            name=m.group(2)
            nxt=formula[i+m.end()] if i+m.end()<n else ''
            if nxt=='(' or name in ('TRUE','FALSE'):
                out.append(names.get(name, name)); i+=m.end(); continue
        out.append(ch); i+=1
    return ''.join(out)

if __name__=="__main__":
    tests=['=IF(ISNUMBER(SEARCH("4.5G",A1)),1,IF(ISNUMBER(SEARCH("5G",A1)),2,""))',
           '=_xlfn.IFS(ISNUMBER(SEARCH("4.5G",A1)),1,ISNUMBER(SEARCH("5G",A1)),2,TRUE,"")',
           '=IFERROR(LOOKUP(2^15,SEARCH({"5G","4.5G"},A1),{2,1}),"")',
           '=IFERROR(VLOOKUP(A1,Tablo!$A$2:$B$30,2,FALSE),"")',
           '=IF(COUNTIF(A1,"*4.5G*"),1,IF(COUNTIF(A1,"*5G*"),2,""))',
           '=SUMPRODUCT(--(B3:B402<>C3:C402))']
    for t in tests: print(to_turkish(t))
