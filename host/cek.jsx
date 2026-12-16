// Ketik Efek — "Cek kemampuan" dan "Lihat komponen klip" (ES3).
// Hanya membaca proyek. Tulisan: file uji sementara di folder proyek (langsung dihapus) dan hasil cek di Desktop.

// Tulis semua komponen + properti klip video terpilih. Mengembalikan jumlah klip yang ditulis.
function keDumpPilihan(pilih, tulis) {
    var n = 0;
    var i, c, p, item, comp, prop, nilai, tv;
    for (i = 0; pilih && i < pilih.length; i++) {
        item = pilih[i];
        if (item.mediaType !== "Video") continue;
        n++;
        tulis("--- Klip: " + item.name + " | start " + item.start.seconds + " | end " + item.end.seconds +
            " | inPoint " + item.inPoint.seconds);
        for (c = 0; c < item.components.numItems; c++) {
            comp = item.components[c];
            tulis("  [" + c + "] " + comp.displayName + " (" + comp.matchName + ")");
            for (p = 0; p < comp.properties.numItems; p++) {
                prop = comp.properties[p];
                nilai = "?";
                try { nilai = String(prop.getValue()); } catch (e1) { nilai = "tidak terbaca"; }
                tv = "";
                try { tv = prop.isTimeVarying() ? " [keyframe]" : ""; } catch (e2) { tv = ""; }
                tulis("      " + p + ". " + prop.displayName + " = " + nilai + tv);
            }
        }
    }
    return n;
}

function keDump() {
    var out = [];
    var seq = app.project.activeSequence;
    if (!seq) return "Buka sekuens dulu.";
    var pilih = typeof seq.getSelection === "function" ? seq.getSelection() : [];
    var n = keDumpPilihan(pilih, function (s) { out.push(s); });
    return n ? out.join("\n") : "Pilih klip video dulu di timeline, lalu tekan lagi.";
}

function keCek() {
    var out = [];
    function tulis(s) { out.push(s); }
    function coba(label, fn) {
        try {
            var r = fn();
            tulis((r === false ? "[X] " : "[OK] ") + label + (r === true || r === false || r === undefined ? "" : ": " + r));
        } catch (e) {
            tulis("[X] " + label + ": ERROR " + e);
        }
    }

    tulis("=== Ketik Efek - hasil cek ===");
    coba("Versi Premiere", function () { return app.version + " build " + app.build; });
    coba("Locale ExtendScript", function () { return $.locale; });
    coba("Proyek terbuka", function () { return app.project && app.project.path ? app.project.path : false; });

    var seq = null;
    coba("Sekuens aktif", function () {
        seq = app.project.activeSequence;
        if (!seq) return false;
        return seq.name + " | " + seq.frameSizeHorizontal + "x" + seq.frameSizeVertical +
            " | timebase " + seq.timebase + " | V" + seq.videoTracks.numTracks + " A" + seq.audioTracks.numTracks;
    });

    // Track kosong
    if (seq) {
        coba("Isi track video", function () {
            var s = [];
            for (var i = 0; i < seq.videoTracks.numTracks; i++) {
                var t = seq.videoTracks[i];
                s.push("V" + (i + 1) + "=" + t.clips.numItems + " klip" + (t.isLocked && t.isLocked() ? " (lock)" : ""));
            }
            return s.join(", ");
        });
        coba("Posisi playhead (dtk)", function () { return seq.getPlayerPosition().seconds; });
    }

    // Seleksi
    var pilih = null;
    coba("Sequence.getSelection ada", function () { return seq ? typeof seq.getSelection : false; });
    coba("Jumlah klip terpilih", function () {
        pilih = seq.getSelection();
        return pilih.length;
    });

    // Komponen klip terpilih (untuk nama properti Lumetri, Opacity, Motion, dll.)
    coba("Komponen klip terpilih", function () {
        var n = keDumpPilihan(pilih, tulis);
        return n ? "lihat daftar di atas" : "tidak ada klip video terpilih";
    });

    // Audio tertaut
    coba("Audio di posisi klip terpilih", function () {
        if (!pilih || !pilih.length) return false;
        var v = pilih[0], n = 0;
        for (var i = 0; i < seq.audioTracks.numTracks; i++) {
            var t = seq.audioTracks[i];
            for (var j = 0; j < t.clips.numItems; j++) {
                var a = t.clips[j];
                if (a.start.seconds === v.start.seconds) n++;
            }
        }
        return n + " klip audio mulai di waktu yang sama";
    });

    // QE
    var qeOk = false;
    coba("QE DOM aktif", function () { app.enableQE(); qeOk = (typeof qe !== "undefined"); return qeOk; });
    if (qeOk) {
        var efek = ["Lumetri Color", "Noise", "Gaussian Blur", "Transform"];
        for (var e = 0; e < efek.length; e++) {
            (function (nama) {
                coba("Efek '" + nama + "'", function () { return qe.project.getVideoEffectByName(nama) ? true : false; });
            })(efek[e]);
        }
        var trans = ["Cross Dissolve", "Dip to Black", "Dip to White"];
        for (var t = 0; t < trans.length; t++) {
            (function (nama) {
                coba("Transisi '" + nama + "'", function () { return qe.project.getVideoTransitionByName(nama) ? true : false; });
            })(trans[t]);
        }
        coba("Daftar efek video (contoh)", function () {
            var l = qe.project.getVideoEffectList();
            return l.length + " efek; 15 pertama: " + l.slice(0, 15).join(" | ");
        });

        var qseq = null;
        coba("QE sekuens aktif", function () { qseq = qe.project.getActiveSequence(); return qseq ? true : false; });
        coba("QE exportFramePNG ada", function () { return qseq ? typeof qseq.exportFramePNG : false; });
        coba("QE klip pertama di V1", function () {
            var tr = qseq.getVideoTrackAt(0);
            for (var i = 0; i < tr.numItems; i++) {
                var it = tr.getItemAt(i);
                if (it && it.type !== "Empty") {
                    return it.name + " | setSpeed:" + typeof it.setSpeed +
                        " | addTransition:" + typeof it.addTransition +
                        " | addVideoEffect:" + typeof it.addVideoEffect;
                }
            }
            return "V1 kosong";
        });
    }

    // Tulis ke folder proyek
    coba("Bisa menulis di folder proyek", function () {
        var dir = new File(app.project.path).parent;
        var f = new File(dir.fsName + "/ketik-efek-uji.tmp");
        if (!f.open("w")) return false;
        f.write("uji"); f.close();
        var ok = f.exists; f.remove();
        return ok ? dir.fsName : false;
    });

    tulis("=== selesai ===");
    var teks = out.join("\n");
    try {
        if (!Folder.desktop) return teks;
        var f = new File(Folder.desktop.fsName + "/ketik-efek-cek.txt");
        f.encoding = "UTF-8";
        if (f.open("w")) {
            f.write(teks);
            f.close();
            teks += "\nSIMPAN:" + f.fsName;
        }
    } catch (e) {
        // Desktop tidak bisa ditulis: hasil tetap tampil di panel.
    }
    return teks;
}
