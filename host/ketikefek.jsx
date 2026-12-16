// Ketik Efek — host ExtendScript (ES3). Membaca konteks timeline dan menjalankan langkah dari panel.
var KE = KE || {};

(function () {
    var folder = (new File($.fileName)).parent.fsName;
    $.evalFile(folder + '/util.jsx');
})();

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
