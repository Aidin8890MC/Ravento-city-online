/* Minimal GLB reader for EXT_meshopt_compression + KHR_mesh_quantization.
   Decodes one mesh (game "part") at a time, synchronously, into typed arrays. */
(function (root) {
  'use strict';
  var MD = function () { return root.MeshoptDecoder; };
  var CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  var NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

  function parse(ab) {
    var dv = new DataView(ab);
    if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB');
    var off = 12, json = null, bin = null;
    while (off < ab.byteLength) {
      var len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true), s = off + 8;
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, s, len)));
      else if (type === 0x004e4942) bin = new Uint8Array(ab, s, len);
      off = s + len;
    }
    return { json: json, bin: bin, views: {} };
  }

  function viewBytes(G, vi) {
    if (G.views[vi]) return G.views[vi];
    var v = G.json.bufferViews[vi], e = v.extensions && v.extensions.EXT_meshopt_compression, out;
    if (e) {
      out = new Uint8Array(e.count * e.byteStride);
      MD().decodeGltfBuffer(out, e.count, e.byteStride, G.bin.subarray(e.byteOffset, e.byteOffset + e.byteLength), e.mode, e.filter);
    } else {
      out = G.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    }
    return (G.views[vi] = out);
  }

  // Returns a tightly packed typed array for the accessor.
  function readAcc(G, ai) {
    var a = G.json.accessors[ai], v = G.json.bufferViews[a.bufferView], T = CT[a.componentType], n = NC[a.type];
    var src = viewBytes(G, a.bufferView), esz = T.BYTES_PER_ELEMENT * n, stride = v.byteStride || esz;
    var base = (a.byteOffset || 0), out = new T(a.count * n), ob = new Uint8Array(out.buffer);
    if (stride === esz) ob.set(src.subarray(base, base + a.count * esz));
    else for (var i = 0; i < a.count; i++) ob.set(src.subarray(base + i * stride, base + i * stride + esz), i * esz);
    return out;
  }

  // Decode mesh #i. Positions are dequantized with the node transform exactly like the original loader.
  function decodePart(G, i) {
    var j = G.json, prim = j.meshes[i].primitives[0], node = j.nodes[i], at = prim.attributes;
    var pa = j.accessors[at.POSITION], praw = readAcc(G, at.POSITION), pos;
    if (pa.componentType === 5122) {
      var lo = node.translation, sc = node.scale, nv = pa.count;
      pos = new Float32Array(nv * 3);
      for (var k = 0, q = 0; k < nv; k++, q += 3) { pos[q] = praw[q] * sc[0] + lo[0]; pos[q + 1] = praw[q + 1] * sc[1] + lo[1]; pos[q + 2] = praw[q + 2] * sc[2] + lo[2]; }
    } else pos = praw;
    var res = {
      pos: pos,
      nor: at.NORMAL !== undefined ? readAcc(G, at.NORMAL) : null,
      col: at.COLOR_0 !== undefined ? readAcc(G, at.COLOR_0) : null,
      uv: at.TEXCOORD_0 !== undefined ? readAcc(G, at.TEXCOORD_0) : null,
      idx: prim.indices !== undefined ? readAcc(G, prim.indices) : null
    };
    G.views = {}; // release decoded temporary buffers
    return res;
  }

  root.GLBX = { parse: parse, decodePart: decodePart };
})(typeof window !== 'undefined' ? window : globalThis);
