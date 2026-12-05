const BORDRO_CONFIG = {
  aktifYil: 2026,
  sgkTavan: 297270.0,
  damgaVergisiOrani: 0.00759,
  calisanTipleri: {
    normal: {
      etiket: "Normal",
      sgkIsciOrani: 0.14,
      issizIsciOrani: 0.01
    },
    emekli: {
      etiket: "Emekli",
      sgkIsciOrani: 0.075,
      issizIsciOrani: 0.0
    }
  },
  // Kümülatif gelir vergisi dilimleri: [ustSinir, bazVergi, altSinir, oran]
  // ustSinir için null değeri sonsuz / en üst dilim anlamına gelir
  vergiDilimleri: [
    [190000, 0, 0, 0.15],
    [400000, 28500, 190000, 0.20],
    [1500000, 70500, 400000, 0.27],
    [5300000, 367500, 1500000, 0.35],
    [null, 1697500, 5300000, 0.40]
  ],
  // Ay bazlı asgari ücret istisnaları (1-12)
  asgariUcretIstisnalari: {
    1: { gv: 4211.325, dv: 250.6977 },
    2: { gv: 4211.325, dv: 250.6977 },
    3: { gv: 4211.325, dv: 250.6977 },
    4: { gv: 4211.325, dv: 250.6977 },
    5: { gv: 4211.325, dv: 250.6977 },
    6: { gv: 4211.325, dv: 250.6977 },
    7: { gv: 4537.75,  dv: 250.6977 },
    8: { gv: 5615.10,  dv: 250.6977 },
    9: { gv: 5615.10,  dv: 250.6977 },
    10: { gv: 5615.10, dv: 250.6977 },
    11: { gv: 5615.10, dv: 250.6977 },
    12: { gv: 5615.10, dv: 250.6977 }
  },
  aylar: [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
  ]
};
