import { getGlobalLiteRtPromise, loadAndCompile, loadLiteRt, Tensor, type CompiledModel } from '@litertjs/core';
import runtimeScript from '@litertjs/core/wasm/litert_wasm_compat_internal.js?url';
import runtimeWasm from '@litertjs/core/wasm/litert_wasm_compat_internal.wasm?url';
import modelUrl from '../android/app/src/main/assets/models/efficientnet_lite0.tflite?url';
import modelLabels from '../android/app/src/main/assets/models/labels_without_background.txt?raw';
import { productPhotoInputSize } from './product-photo-category';

const labels = modelLabels.trimEnd().split(/\r?\n/);
let model: Promise<CompiledModel> | undefined;

function getModel() {
  model ??= (async () => {
    const scriptUrl = new URL(runtimeScript, document.baseURI);
    const wasmUrl = new URL(runtimeWasm, document.baseURI);
    if (new URL('litert_wasm_compat_internal.wasm', scriptUrl).href !== wasmUrl.href) {
      throw new Error('The local model runtime files are unavailable.');
    }
    await (getGlobalLiteRtPromise() ?? loadLiteRt(scriptUrl.href));
    return loadAndCompile(modelUrl, { accelerator: 'wasm' });
  })().catch(() => {
    model = undefined;
    throw new Error('Could not load photo recognition. Keep SmartShop running and try again.');
  });
  return model;
}

export async function classifyProductPhotoInBrowser(rgb: Uint8Array) {
  const classifier = await getModel();
  const input = new Tensor(rgb, [1, productPhotoInputSize, productPhotoInputSize, 3]);
  try {
    const output = await classifier.run(input);
    try {
      const probabilities = await output[0].data();
      if (!(probabilities instanceof Uint8Array) || probabilities.length !== labels.length) {
        throw new Error('The browser model returned an unexpected result.');
      }
      let best = 0;
      for (let index = 1; index < probabilities.length; index++) {
        if (probabilities[index] > probabilities[best]) best = index;
      }
      // The bundled model's UINT8 softmax tensor has scale 1/256 and zero point 0.
      return { label: labels[best], score: probabilities[best] / 256 };
    } finally {
      for (const tensor of output) tensor.delete();
    }
  } finally {
    input.delete();
  }
}
