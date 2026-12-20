// Saham IDX yang di-scan (kode tanpa .JK). Tambah/kurangi sesukamu.
(function (root) {
  const TICKERS = [
    'BBCA','BBRI','BMRI','BBNI','BRIS','ARTO','BBTN','BDMN','TLKM','ISAT','EXCL','MTEL','TOWR',
    'ASII','UNTR','ADRO','PTBA','ITMG','HRUM','INDY','ANTM','INCO','MDKA','TINS','MBMA','NCKL',
    'MEDC','PGAS','AKRA','ESSA','AMMN','BREN','CUAN','PGEO','BRPT','TPIA','UNVR','ICBP','INDF',
    'MYOR','KLBF','SIDO','CPIN','JPFA','AMRT','MAPI','ACES','ERAA','SMGR','INTP','INKP','TKIM',
    'GOTO','BUKA','EMTK','JSMR','PWON','BSDE','CTRA','SMRA','HEAL','MIKA','SRTG','AALI','LSIP',
    'SCMA','MNCN','ELSA','RAJA','WIFI'
  ];
  root.TICKERS = TICKERS;
  if (typeof module !== 'undefined') module.exports = TICKERS;
})(typeof window !== 'undefined' ? window : globalThis);
