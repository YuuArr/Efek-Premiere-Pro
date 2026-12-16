// Ketik Efek — utilitas ExtendScript (ES3, tanpa objek JSON bawaan).

// Serializer JSON: keluaran hanya ASCII supaya aman melewati evalScript.
function keJson(nilai) {
    var i, bagian, kunci;
    if (nilai === null || nilai === undefined) return 'null';
    var jenis = typeof nilai;
    if (jenis === 'boolean') return nilai ? 'true' : 'false';
    if (jenis === 'number') return isFinite(nilai) ? String(nilai) : 'null';
    if (jenis === 'string') return keJsonTeks(nilai);
    if (Object.prototype.toString.call(nilai) === '[object Array]') {
        bagian = [];
        for (i = 0; i < nilai.length; i++) bagian.push(keJson(nilai[i]));
        return '[' + bagian.join(',') + ']';
    }
    bagian = [];
    for (kunci in nilai) {
        if (!Object.prototype.hasOwnProperty.call(nilai, kunci)) continue;
        if (nilai[kunci] === undefined || typeof nilai[kunci] === 'function') continue;
        bagian.push(keJsonTeks(kunci) + ':' + keJson(nilai[kunci]));
    }
    return '{' + bagian.join(',') + '}';
}

function keJsonTeks(s) {
    var hasil = '"';
    var i, c, kode, hex;
    s = String(s);
    for (i = 0; i < s.length; i++) {
        c = s.charAt(i);
        kode = s.charCodeAt(i);
        if (c === '"') hasil += '\\"';
        else if (c === '\\') hasil += '\\\\';
        else if (c === '\n') hasil += '\\n';
        else if (c === '\r') hasil += '\\r';
        else if (c === '\t') hasil += '\\t';
        else if (kode < 0x20 || kode > 0x7e) {
            hex = kode.toString(16);
            while (hex.length < 4) hex = '0' + hex;
            hasil += '\\u' + hex;
        } else hasil += c;
    }
    return hasil + '"';
}

var KE_BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// base64 -> string biner (satu karakter per byte), untuk ditulis dengan File.encoding = "BINARY".
function keBase64Decode(s) {
    var hasil = [];
    var buffer = 0;
    var bit = 0;
    var i, nilai;
    for (i = 0; i < s.length; i++) {
        nilai = KE_BASE64.indexOf(s.charAt(i));
        if (nilai < 0) continue;
        buffer = (buffer << 6) | nilai;
        bit += 6;
        if (bit >= 8) {
            bit -= 8;
            hasil.push(String.fromCharCode((buffer >> bit) & 0xff));
        }
    }
    return hasil.join('');
}

// app.project.path di Windows bisa berawalan \\?\ (path panjang).
function keBersihkanPath(p) {
    p = String(p || '');
    if (p.substr(0, 4) === '\\\\?\\') p = p.substr(4);
    return p;
}

function keFolderDari(p) {
    var i = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/'));
    return i > 0 ? p.substr(0, i) : '';
}

function keDua(n) {
    return (n < 10 ? '0' : '') + n;
}

// Timecode non-drop HH:MM:SS:FF (sama dengan panel/js/waktu.js).
function keTimecode(detik, fps) {
    var basis = Math.round(fps);
    var total = Math.max(0, Math.round(detik * fps));
    var ff = total % basis;
    var totalDetik = Math.floor(total / basis);
    return keDua(Math.floor(totalDetik / 3600)) + ':' + keDua(Math.floor(totalDetik / 60) % 60) + ':' +
        keDua(totalDetik % 60) + ':' + keDua(ff);
}
