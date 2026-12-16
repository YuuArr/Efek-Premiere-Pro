// Ketik Efek — host ExtendScript (ES3). Membaca konteks timeline dan menjalankan langkah dari panel.
var KE = KE || {};
KE.galatMuat = '';

// Folder host. Panel mengisi KE_FOLDER_HOST dari path ekstensi CEP, karena $.fileName
// saat dimuat lewat ScriptPath tidak selalu menunjuk ke file ini.
KE.folderHost = function () {
    if (typeof KE_FOLDER_HOST === 'string' && KE_FOLDER_HOST) return KE_FOLDER_HOST;
    return (new File($.fileName)).parent.fsName;
};

// $.evalFile harus dipanggil di tingkat atas: dari dalam fungsi, definisi file itu menjadi lokal.
// Gagal memuat tidak melempar: dicatat di KE.galatMuat, lalu panel memuat ulang dengan folder yang benar.
try {
    $.evalFile(KE.folderHost() + '/util.jsx');
} catch (e) {
    KE.galatMuat += 'util.jsx: ' + e + '; ';
}

KE.TICKS_PER_DETIK = 254016000000;
KE.EKSTENSI_DIAM = /\.(png|jpe?g|psd|tiff?|bmp|gif)$/i;

KE.fps = function (seq) {
    return Math.round((KE.TICKS_PER_DETIK / Number(seq.timebase)) * 1000) / 1000;
};

// Indeks track video tempat TrackItem berada (TrackItem 13.x tidak punya indeks track).
KE.trackDari = function (seq, item) {
    var t, j, c;
    for (t = 0; t < seq.videoTracks.numTracks; t++) {
        for (j = 0; j < seq.videoTracks[t].clips.numItems; j++) {
            c = seq.videoTracks[t].clips[j];
            if (c === item || (c.start.ticks === item.start.ticks && c.end.ticks === item.end.ticks && c.name === item.name)) return t;
        }
    }
    return -1;
};

KE.gambarDiam = function (item) {
    var media = '';
    try {
        media = item.projectItem.getMediaPath();
    } catch (e) {
        media = item.name;
    }
    return KE.EKSTENSI_DIAM.test(String(media));
};

KE.bacaKonteks = function () {
    var seq = app.project.activeSequence;
    if (!seq) return { ok: false, pesan: 'Buka sekuens dulu.' };
    var path = keBersihkanPath(app.project.path);
    var hasil = {
        ok: true,
        seq: {
            lebar: seq.frameSizeHorizontal,
            tinggi: seq.frameSizeVertical,
            fps: KE.fps(seq),
            playhead: seq.getPlayerPosition().seconds
        },
        folderProyek: path ? keFolderDari(path) : null,
        pilih: [],
        tracks: []
    };
    var t, j, c, track, pilihan, item;
    for (t = 0; t < seq.videoTracks.numTracks; t++) {
        track = [];
        for (j = 0; j < seq.videoTracks[t].clips.numItems; j++) {
            c = seq.videoTracks[t].clips[j];
            track.push([c.start.seconds, c.end.seconds]);
        }
        hasil.tracks.push(track);
    }
    pilihan = typeof seq.getSelection === 'function' ? seq.getSelection() : [];
    for (j = 0; j < pilihan.length; j++) {
        item = pilihan[j];
        if (item.mediaType !== 'Video') continue;
        t = KE.trackDari(seq, item);
        if (t < 0) continue;
        hasil.pilih.push({
            track: t,
            mulai: item.start.seconds,
            akhir: item.end.seconds,
            inPoint: item.inPoint.seconds,
            nama: item.name,
            diam: KE.gambarDiam(item)
        });
    }
    return hasil;
};

KE.konteks = function () {
    try {
        return keJson(KE.bacaKonteks());
    } catch (e) {
        return keJson({ ok: false, pesan: 'Gagal membaca timeline: ' + e });
    }
};

// ---- Eksekutor langkah ----
// Setiap langkah dari panel dijalankan berurutan. Galat pertama menghentikan proses dan dilaporkan
// bersama jumlah perubahan yang sudah terjadi (untuk Ctrl+Z).

KE.NAMA_BIN = 'Ketik Efek';

KE.galat = function (pesan) {
    var e = new Error(pesan);
    e.keterangan = pesan;
    return e;
};

KE.Pelaksana = function (seq) {
    this.seq = seq;
    this.fps = KE.fps(seq);
    this.toleransi = 0.5 / this.fps;
    this.undo = 0;
    this.ids = {};
};

KE.Pelaksana.prototype.cariKlip = function (track, mulai) {
    var t = this.seq.videoTracks[track];
    var j, c;
    if (t) {
        for (j = 0; j < t.clips.numItems; j++) {
            c = t.clips[j];
            if (Math.abs(c.start.seconds - mulai) <= this.toleransi) return { klip: c, track: track, indeks: j };
        }
    }
    throw KE.galat('klip di V' + (track + 1) + ' pada ' + mulai + ' dtk tidak ditemukan');
};

// Ref {track, mulai} -> satu klip; ref {id} -> semua potongan yang disisipkan dengan id itu.
KE.Pelaksana.prototype.daftarKlip = function (ref) {
    var hasil = [];
    var i, daftar;
    if (ref.id !== undefined) {
        daftar = this.ids[ref.id];
        if (!daftar) throw KE.galat('id "' + ref.id + '" belum disisipkan');
        for (i = 0; i < daftar.length; i++) hasil.push(this.cariKlip(daftar[i].track, daftar[i].mulai));
        return hasil;
    }
    return [this.cariKlip(ref.track, ref.mulai)];
};

// Item QE ke-k yang bukan "Empty" = klip DOM ke-k di track yang sama.
KE.Pelaksana.prototype.qeItem = function (info) {
    app.enableQE();
    var qt = qe.project.getActiveSequence().getVideoTrackAt(info.track);
    var k = -1;
    var i, item;
    for (i = 0; i < qt.numItems; i++) {
        item = qt.getItemAt(i);
        if (!item || item.type === 'Empty') continue;
        k++;
        if (k === info.indeks) return item;
    }
    throw KE.galat('klip QE untuk V' + (info.track + 1) + ' tidak ditemukan');
};

KE.komponen = function (klip, nama) {
    var i;
    for (i = 0; i < klip.components.numItems; i++) {
        if (klip.components[i].displayName === nama) return klip.components[i];
    }
    return null;
};

KE.properti = function (klip, namaKomponen, nama, urutan) {
    var komp = KE.komponen(klip, namaKomponen);
    var ke = 0;
    var i;
    if (!komp) throw KE.galat('komponen "' + namaKomponen + '" tidak ada di klip');
    for (i = 0; i < komp.properties.numItems; i++) {
        if (komp.properties[i].displayName !== nama) continue;
        if (ke === (urutan || 0)) return komp.properties[i];
        ke++;
    }
    throw KE.galat('properti "' + nama + '" tidak ada di ' + namaKomponen);
};

KE.Pelaksana.prototype.efek = function (l) {
    var daftar = this.daftarKlip(l.klip);
    var i, efek;
    for (i = 0; i < daftar.length; i++) {
        if (KE.komponen(daftar[i].klip, l.nama)) continue;
        app.enableQE();
        efek = qe.project.getVideoEffectByName(l.nama);
        if (!efek) throw KE.galat('efek "' + l.nama + '" tidak ada di Premiere');
        this.qeItem(daftar[i]).addVideoEffect(efek);
        this.undo++;
        if (!KE.komponen(daftar[i].klip, l.nama)) throw KE.galat('efek "' + l.nama + '" gagal ditambahkan');
    }
};

KE.Pelaksana.prototype.nilai = function (l) {
    var daftar = this.daftarKlip(l.klip);
    var i, prop;
    for (i = 0; i < daftar.length; i++) {
        prop = KE.properti(daftar[i].klip, l.komponen, l.properti, l.urutan);
        if (prop.isTimeVarying()) {
            prop.setTimeVarying(false);
            this.undo++;
        }
        prop.setValue(l.nilai, true);
        this.undo++;
    }
};

// Kunci lama dibuang dulu (setTimeVarying false), lalu kunci baru ditulis pada waktu media klip.
KE.Pelaksana.prototype.kunci = function (l) {
    var daftar = this.daftarKlip(l.klip);
    var i, j, prop, t, adaKunci;
    for (i = 0; i < daftar.length; i++) {
        prop = KE.properti(daftar[i].klip, l.komponen, l.properti, l.urutan);
        adaKunci = prop.isTimeVarying();
        prop.setTimeVarying(false);
        if (adaKunci) this.undo++;
        prop.setTimeVarying(true);
        this.undo++;
        for (j = 0; j < l.kunci.length; j++) {
            t = daftar[i].klip.inPoint.seconds + l.kunci[j][0];
            prop.addKey(t);
            prop.setValueAtKey(t, l.kunci[j][1], true);
            this.undo += 2;
        }
    }
};

KE.Pelaksana.prototype.kecepatan = function (l) {
    var daftar = this.daftarKlip(l.klip);
    var i;
    for (i = 0; i < daftar.length; i++) {
        this.qeItem(daftar[i]).setSpeed(l.faktor, '', false, false, false);
        this.undo++;
    }
};

KE.Pelaksana.prototype.transisi = function (l) {
    app.enableQE();
    var tr = qe.project.getVideoTransitionByName(l.nama);
    if (!tr) throw KE.galat('transisi "' + l.nama + '" tidak ada di Premiere');
    var daftar = this.daftarKlip(l.klip);
    var i;
    for (i = 0; i < daftar.length; i++) {
        this.qeItem(daftar[i]).addTransition(tr, l.diAwal, l.durasiTC, '00:00:00:00', 0.5, false, true);
        this.undo++;
    }
};

// Audio tertaut = klip audio yang mulai di waktu sama dan berasal dari media yang sama.
KE.Pelaksana.prototype.bisukan = function (l) {
    var daftar = this.daftarKlip(l.klip);
    var i, t, j, video, a, n;
    for (i = 0; i < daftar.length; i++) {
        video = daftar[i].klip;
        n = 0;
        for (t = 0; t < this.seq.audioTracks.numTracks; t++) {
            for (j = 0; j < this.seq.audioTracks[t].clips.numItems; j++) {
                a = this.seq.audioTracks[t].clips[j];
                if (Math.abs(a.start.seconds - video.start.seconds) > this.toleransi) continue;
                if (a.projectItem.nodeId !== video.projectItem.nodeId) continue;
                KE.properti(a, 'Volume', 'Level').setValue(0, true);
                this.undo++;
                n++;
            }
        }
        if (!n) throw KE.galat('tidak ada audio tertaut ke klip "' + video.name + '"');
    }
};

KE.Pelaksana.prototype.tulisPng = function (l) {
    var folder = new Folder(keFolderDari(l.path));
    if (!folder.exists) folder.create();
    var f = new File(l.path);
    f.encoding = 'BINARY';
    if (!f.open('w')) throw KE.galat('tidak bisa menulis ' + l.path);
    f.write(keBase64Decode(l.base64));
    f.close();
};

// QE menambahkan ".png" sendiri, jadi path dikirim tanpa ekstensi. [uji]
KE.Pelaksana.prototype.eksporFrame = function (l) {
    var folder = new Folder(keFolderDari(l.path));
    if (!folder.exists) folder.create();
    app.enableQE();
    qe.project.getActiveSequence().exportFramePNG(keTimecode(l.detik, this.fps), l.path.replace(/\.png$/i, ''));
    if (!(new File(l.path)).exists) throw KE.galat('frame tidak tersimpan di ' + l.path);
};

KE.binKetikEfek = function () {
    var root = app.project.rootItem;
    var i;
    for (i = 0; i < root.children.numItems; i++) {
        if (root.children[i].type === ProjectItemType.BIN && root.children[i].name === KE.NAMA_BIN) return root.children[i];
    }
    return root.createBin(KE.NAMA_BIN);
};

KE.cariDiBin = function (bin, path) {
    var i;
    for (i = 0; i < bin.children.numItems; i++) {
        if (bin.children[i].getMediaPath && bin.children[i].getMediaPath() === path) return bin.children[i];
    }
    return null;
};

KE.Pelaksana.prototype.itemProyek = function (path) {
    var bin = KE.binKetikEfek();
    var item = KE.cariDiBin(bin, path);
    if (item) return item;
    if (!(new File(path)).exists) throw KE.galat('file tidak ditemukan: ' + path);
    app.project.importFiles([path], true, bin, false);
    this.undo++;
    item = KE.cariDiBin(bin, path);
    if (!item) throw KE.galat('file tidak bisa diimpor: ' + path);
    return item;
};

// Taruh media di track pada waktu mulai selama durasi. Dengan ulang, media pendek disambung berulang.
KE.Pelaksana.prototype.sisip = function (l) {
    var item = this.itemProyek(l.path);
    var track = this.seq.videoTracks[l.track];
    if (!track) throw KE.galat('track V' + (l.track + 1) + ' tidak ada');
    var masuk = item.getInPoint(4).seconds;
    var keluarAsli = item.getOutPoint(4).seconds;
    var panjang = l.ulang ? keluarAsli - masuk : l.durasi;
    if (!(panjang > 0)) throw KE.galat('durasi media ' + l.path + ' tidak terbaca');
    var akhir = l.mulai + l.durasi;
    var posisi = l.mulai;
    var potongan = [];
    var ambil;
    while (posisi < akhir - this.toleransi && potongan.length < 500) {
        ambil = Math.min(panjang, akhir - posisi);
        item.setOutPoint(masuk + ambil, 4);
        track.overwriteClip(item, posisi);
        this.undo++;
        potongan.push({ track: l.track, mulai: posisi });
        posisi += ambil;
    }
    if (l.ulang) item.setOutPoint(keluarAsli, 4);
    this.ids[l.id] = potongan;
};

// Hanya op ini yang boleh dipanggil dari panel.
KE.OPS = { efek: 1, nilai: 1, kunci: 1, kecepatan: 1, transisi: 1, bisukan: 1, tulisPng: 1, eksporFrame: 1, sisip: 1 };

KE.Pelaksana.prototype.jalankan = function (langkah) {
    var n, l;
    for (n = 0; n < langkah.length; n++) {
        l = langkah[n];
        try {
            if (!Object.prototype.hasOwnProperty.call(KE.OPS, l.op)) {
                throw KE.galat('langkah tidak dikenal: ' + l.op);
            }
            this[l.op](l);
        } catch (e) {
            return {
                ok: false,
                pesan: 'Langkah ' + (n + 1) + ' (' + l.op + ') gagal: ' + (e.keterangan || e.message || String(e)),
                gagalDi: n,
                undo: this.undo,
                ids: this.ids
            };
        }
    }
    return { ok: true, pesan: '', undo: this.undo, ids: this.ids };
};

KE.jalankan = function (langkah) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return keJson({ ok: false, pesan: 'Buka sekuens dulu.', undo: 0, ids: {} });
        return keJson(new KE.Pelaksana(seq).jalankan(langkah));
    } catch (e) {
        return keJson({ ok: false, pesan: 'Gagal menjalankan efek: ' + e, undo: 0, ids: {} });
    }
};

// ---- Alat bantu panel ----

try {
    $.evalFile(KE.folderHost() + '/cek.jsx');
} catch (e) {
    KE.galatMuat += 'cek.jsx: ' + e + '; ';
}

KE.cek = function () {
    try {
        return keCek();
    } catch (e) {
        return 'Cek gagal: ' + e;
    }
};

KE.dump = function () {
    try {
        return keDump();
    } catch (e) {
        return 'Gagal membaca komponen: ' + e;
    }
};

// Dialog pilih file (overlay debu/grain). Mengembalikan path, atau "" bila dibatalkan.
KE.pilihFile = function (judul) {
    var f = File.openDialog(judul || 'Pilih file');
    return keJson({ ok: true, path: f ? f.fsName : '' });
};
