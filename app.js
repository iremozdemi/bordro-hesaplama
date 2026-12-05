let hesaplananSonuclar = [];

function getAsgariUcretIstisnalari(ay) {
  const istisna = BORDRO_CONFIG.asgariUcretIstisnalari[ay];
  if (!istisna) {
    return { gv: 0, dv: 0 };
  }
  return istisna;
}

function hesaplaKumulatifVergi(kgvm) {
  if (kgvm <= 0) return 0;

  for (const [ustSinir, bazVergi, altSinir, oran] of BORDRO_CONFIG.vergiDilimleri) {
    if (ustSinir === null || kgvm <= ustSinir) {
      return bazVergi + (kgvm - altSinir) * oran;
    }
  }
  return 0;
}

function bruttenNete(brut, kgvmOnceki, ay, calisanTipi) {
  const tipParam = BORDRO_CONFIG.calisanTipleri[calisanTipi] || BORDRO_CONFIG.calisanTipleri.normal;
  const sgkMatrah = Math.min(brut, BORDRO_CONFIG.sgkTavan);

  const sgkIsci = sgkMatrah * tipParam.sgkIsciOrani;
  const issizIsci = sgkMatrah * tipParam.issizIsciOrani;
  const toplamSgk = sgkIsci + issizIsci;

  const matrahAy = brut - toplamSgk;
  const kgvmYeni = kgvmOnceki + matrahAy;

  const hesaplananGv = hesaplaKumulatifVergi(kgvmYeni) - hesaplaKumulatifVergi(kgvmOnceki);
  const { gv: j, dv: l } = getAsgariUcretIstisnalari(ay);

  const odenecekGv = Math.max(0.0, hesaplananGv - j);
  const odenecekDv = Math.max(0.0, (brut * BORDRO_CONFIG.damgaVergisiOrani) - l);

  const net = brut - toplamSgk - odenecekGv - odenecekDv;
  return { net, matrahAy };
}

function nettenBruteCozucu(hedefNet, kgvmOnceki, ay, calisanTipi) {
  if (hedefNet <= 0) {
    return { brut: 0.0, matrahAy: 0.0 };
  }

  let low = hedefNet;
  let high = hedefNet * 4.0;

  for (let i = 0; i < 100; i++) {
    const mid = (low + high) / 2.0;
    const { net: netCalc } = bruttenNete(mid, kgvmOnceki, ay, calisanTipi);
    if (netCalc < hedefNet) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const exactBrut = (low + high) / 2.0;
  const { matrahAy } = bruttenNete(exactBrut, kgvmOnceki, ay, calisanTipi);
  return { brut: exactBrut, matrahAy };
}

function parseTarih(deger) {
  if (deger instanceof Date && !isNaN(deger)) {
    return new Date(deger.getFullYear(), deger.getMonth(), deger.getDate());
  }

  if (typeof deger === "number") {
    // Excel seri tarih değeri
    const parsed = XLSX.SSF.parse_date_code(deger);
    if (parsed) {
      return new Date(parsed.y, parsed.m - 1, parsed.d);
    }
  }

  if (typeof deger === "string") {
    const temiz = deger.trim();
    // GG.AA.YYYY veya GG/AA/YYYY formatı kontrolü
    const trMatch = temiz.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
    if (trMatch) {
      const gun = parseInt(trMatch[1], 10);
      const ay = parseInt(trMatch[2], 10) - 1;
      const yil = parseInt(trMatch[3], 10);
      return new Date(yil, ay, gun);
    }

    const isoDate = new Date(temiz);
    if (!isNaN(isoDate)) {
      return new Date(isoDate.getFullYear(), isoDate.getMonth(), isoDate.getDate());
    }
  }

  return new Date(BORDRO_CONFIG.aktifYil, 0, 1);
}

function calisilanGunHesapla(yil, ay, girisTarihi) {
  const ayBaslangic = new Date(yil, ay - 1, 1);
  const ayBitis = new Date(yil, ay, 0);

  if (girisTarihi > ayBitis) {
    return 0;
  }

  const baslangic = girisTarihi > ayBaslangic ? girisTarihi : ayBaslangic;
  let sayac = 0;

  const cursor = new Date(baslangic.getTime());
  while (cursor <= ayBitis) {
    const gunIndeks = cursor.getDay(); // 0: Pazar, 6: Cumartesi
    if (gunIndeks >= 1 && gunIndeks <= 5) {
      sayac++;
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return sayac;
}

function sutunBul(kolonlar, anahtarlar) {
  for (const anahtar of anahtarlar) {
    const bulunan = kolonlar.find((c) => c.includes(anahtar));
    if (bulunan) return bulunan;
  }
  return null;
}

function formatTarihYilAyGun(tarih) {
  const y = tarih.getFullYear();
  const m = String(tarih.getMonth() + 1).padStart(2, "0");
  const d = String(tarih.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatPara(sayi) {
  return Number(sayi || 0).toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function satirHesapla(hamSatir) {
  const normalizeSatir = {};
  Object.keys(hamSatir).forEach((key) => {
    normalizeSatir[String(key).trim().toLowerCase()] = hamSatir[key];
  });

  const kolonlar = Object.keys(normalizeSatir);
  const isimCol = sutunBul(kolonlar, ["isim", "ad", "personel"]);
  const netCol = sutunBul(kolonlar, ["net", "maaş", "maas"]);
  const tarihCol = sutunBul(kolonlar, ["tarih", "giriş", "giris"]);
  const devredenCol = sutunBul(kolonlar, ["devreden", "kgvm", "matrah"]);
  const tipCol = sutunBul(kolonlar, ["emekli", "normal", "statü", "statu", "tip"]);

  const isim = isimCol ? String(normalizeSatir[isimCol] ?? "").trim() : "İsimsiz";
  const tamNetMaas = netCol ? parseFloat(normalizeSatir[netCol]) || 0 : 0;
  const girisTarihi = tarihCol ? parseTarih(normalizeSatir[tarihCol]) : new Date(BORDRO_CONFIG.aktifYil, 0, 1);
  let kgvm = devredenCol && !isNaN(parseFloat(normalizeSatir[devredenCol]))
    ? parseFloat(normalizeSatir[devredenCol])
    : 0.0;

  const rawTip = tipCol ? String(normalizeSatir[tipCol] ?? "normal").trim().toLowerCase() : "normal";
  const calisanTipi = rawTip.includes("emekli") ? "emekli" : "normal";
  const statuEtiket = BORDRO_CONFIG.calisanTipleri[calisanTipi].etiket;

  const kisiRow = {
    "İsim": isim,
    "Statü": statuEtiket,
    "İşe Giriş": formatTarihYilAyGun(girisTarihi),
    "Devreden KGVM": Number(kgvm.toFixed(2)),
    "Normal Net Maaş": Number(tamNetMaas.toFixed(2))
  };

  const yil = BORDRO_CONFIG.aktifYil;

  BORDRO_CONFIG.aylar.forEach((ayAd, idx) => {
    const ayNum = idx + 1;
    let hakedilenNet = 0;

    if (girisTarihi.getFullYear() < yil) {
      hakedilenNet = tamNetMaas;
    } else if (girisTarihi.getFullYear() === yil) {
      if (girisTarihi.getMonth() + 1 > ayNum) {
        kisiRow[`${ayAd} Brüt`] = 0.0;
        return;
      } else if (girisTarihi.getMonth() + 1 === ayNum) {
        const calisilanGun = calisilanGunHesapla(yil, ayNum, girisTarihi);
        if (calisilanGun === 0) {
          kisiRow[`${ayAd} Brüt`] = 0.0;
          return;
        }
        hakedilenNet = (tamNetMaas / 30.0) * calisilanGun;
      } else {
        hakedilenNet = tamNetMaas;
      }
    } else {
      kisiRow[`${ayAd} Brüt`] = 0.0;
      return;
    }

    const { brut, matrahAy } = nettenBruteCozucu(hakedilenNet, kgvm, ayNum, calisanTipi);
    kgvm += matrahAy;
    kisiRow[`${ayAd} Brüt`] = Number(brut.toFixed(2));
  });

  return kisiRow;
}

function tabloyuCiz(sonuclar) {
  const thead = document.getElementById("sonucBaslik");
  const tbody = document.getElementById("sonucGovde");
  const wrapper = document.getElementById("sonucAlani");

  if (!sonuclar.length) {
    wrapper.style.display = "none";
    return;
  }

  const basliklar = Object.keys(sonuclar[0]);
  thead.innerHTML = "<tr>" + basliklar.map((b) => `<th>${b}</th>`).join("") + "</tr>";

  tbody.innerHTML = sonuclar
    .map((satir) => {
      const hucreler = basliklar.map((b) => {
        const val = satir[b];
        if (typeof val === "number" && b !== "Devreden KGVM" && b !== "Normal Net Maaş") {
          return `<td>${formatPara(val)}</td>`;
        }
        if (b === "Devreden KGVM" || b === "Normal Net Maaş") {
          return `<td>${formatPara(val)}</td>`;
        }
        return `<td>${val}</td>`;
      });
      return `<tr>${hucreler.join("")}</tr>`;
    })
    .join("");

  wrapper.style.display = "block";
}

function ornekSablonIndir() {
  const ornekVeri = [
    {
      "İsim": "Ayşe Yılmaz",
      "Net Maaş": 45000,
      "İşe Giriş": "01.01.2025",
      "Devreden KGVM": 0,
      "Statü": "Normal"
    },
    {
      "İsim": "Mehmet Kaya",
      "Net Maaş": 55000,
      "İşe Giriş": "16.03.2026",
      "Devreden KGVM": 0,
      "Statü": "Emekli"
    }
  ];

  const ws = XLSX.utils.json_to_sheet(ornekVeri);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Personel_Listesi");
  XLSX.writeFile(wb, `Ornek_Netten_Brute_${BORDRO_CONFIG.aktifYil}.xlsx`);
}

function sonuclariExcelIndir() {
  if (!hesaplananSonuclar.length) return;
  const ws = XLSX.utils.json_to_sheet(hesaplananSonuclar);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `${BORDRO_CONFIG.aktifYil}_Brut_Sonuclari`);
  XLSX.writeFile(wb, `${BORDRO_CONFIG.aktifYil}_Bordro_Sonuclari.xlsx`);
}

function dosyaIsle(file) {
  const durumEl = document.getElementById("durumMesaji");
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array", cellDates: true });
      const ilkSayfa = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[ilkSayfa];
      const satirlar = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

      const temizSatirlar = satirlar.filter((r) =>
        Object.values(r).some((v) => String(v).trim() !== "")
      );

      if (!temizSatirlar.length) {
        durumEl.textContent = "Dosyada işlenecek veri satırı bulunamadı.";
        return;
      }

      hesaplananSonuclar = temizSatirlar.map(satirHesapla);
      tabloyuCiz(hesaplananSonuclar);
      durumEl.textContent = `${hesaplananSonuclar.length} personel için ${BORDRO_CONFIG.aktifYil} netten brüt hesaplaması tamamlandı.`;
    } catch (err) {
      durumEl.textContent = "Dosya okunurken hata oluştu: " + err.message;
    }
  };
  reader.readAsArrayBuffer(file);
}

document.addEventListener("DOMContentLoaded", () => {
  const yilEtiketi = document.getElementById("aktifYilEtiketi");
  if (yilEtiketi) {
    yilEtiketi.textContent = BORDRO_CONFIG.aktifYil;
  }

  const fileInput = document.getElementById("excelDosyasi");
  const dropZone = document.getElementById("dropZone");

  fileInput.addEventListener("change", (e) => {
    if (e.target.files.length > 0) {
      dosyaIsle(e.target.files[0]);
    }
  });

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("dragover");
  });

  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    if (e.dataTransfer.files.length > 0) {
      dosyaIsle(e.dataTransfer.files[0]);
    }
  });

  document.getElementById("sablonIndirBtn").addEventListener("click", ornekSablonIndir);
  document.getElementById("excelIndirBtn").addEventListener("click", sonuclariExcelIndir);
});
