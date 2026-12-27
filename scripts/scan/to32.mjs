// El modelo q4f16 calcula en 16 bits y cada tarjeta grafica redondea a su manera (salen resultados distintos).
// Aqui los pesos siguen guardados en 16 bits, asi que pesa lo mismo, pero se pasan a 32 al cargar y se calcula todo en 32.
//   node scripts/scan/to32.mjs      crea public/scan/siglip2-b32-q4.onnx con el modelo que baja train.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import protobuf from 'protobufjs';

const IN = 'data-raw/scan/model/onnx-community/siglip2-base-patch32-256-ONNX/onnx/vision_model_q4f16.onnx';
const FLOAT = 1, FLOAT16 = 10, INT = 2;

// La parte del formato ONNX que usa este modelo
const Model = protobuf.parse(`syntax = "proto3";
message Tensor { repeated int64 dims = 1; int32 data_type = 2; string name = 8; bytes raw_data = 9; }
message Attribute { string name = 1; optional float f = 2; optional int64 i = 3; optional bytes s = 4; Tensor t = 5; repeated float floats = 7; repeated int64 ints = 8; int32 type = 20; }
message Node { repeated string input = 1; repeated string output = 2; string name = 3; string op_type = 4; repeated Attribute attribute = 5; string domain = 7; }
message Graph { repeated Node node = 1; string name = 2; repeated Tensor initializer = 5; repeated bytes input = 11; repeated bytes output = 12; }
message Opset { string domain = 1; int64 version = 2; }
message Model { int64 ir_version = 1; string producer_name = 2; Graph graph = 7; repeated Opset opset_import = 8; }`, { keepCase: true }).root.lookupType('Model');

const model = Model.decode(readFileSync(IN));
const { graph } = model;
const cast = (input, output) => ({ input: [input], output: [output], name: output + '_cast', op_type: 'Cast', attribute: [{ name: 'to', i: FLOAT, type: INT }] });
for (const node of graph.node) if (node.op_type === 'Cast') node.attribute = cast().attribute;
for (const w of graph.initializer.filter(t => t.data_type === FLOAT16)) {
  graph.node.unshift(cast(w.name + '_f16', w.name));
  w.name += '_f16';
}
writeFileSync('public/scan/siglip2-b32-q4.onnx', Model.encode(Model.fromObject(Model.toObject(model))).finish());
