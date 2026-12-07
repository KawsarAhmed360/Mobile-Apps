package com.smartshop.app;

import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import org.tensorflow.lite.Interpreter;

@CapacitorPlugin(name = "ProductPhotoClassifier")
public class ProductPhotoClassifierPlugin extends Plugin {
    private static final String MODEL_PATH = "models/efficientnet_lite0.tflite";
    private static final String LABELS_PATH = "models/labels_without_background.txt";
    private static final int INPUT_SIZE = 224 * 224 * 3;
    private static final int LABEL_COUNT = 1000;

    @PluginMethod
    public void classify(PluginCall call) {
        String rgb = call.getString("rgb");
        if (rgb == null || rgb.length() != (INPUT_SIZE + 2) / 3 * 4) {
            call.reject("The photo could not be prepared.");
            return;
        }
        bridge.execute(() -> {
            try {
                byte[] pixels = Base64.decode(rgb, Base64.NO_WRAP);
                if (pixels.length != INPUT_SIZE) {
                    call.reject("The photo could not be prepared.");
                    return;
                }
                call.resolve(classifyPixels(pixels));
            } catch (IOException | RuntimeException error) {
                call.reject("Could not analyze this photo. Try another image.", error);
            }
        });
    }

    private JSObject classifyPixels(byte[] pixels) throws IOException {
        AssetManager assets = getContext().getAssets();
        // This quantized model takes unsigned RGB bytes. Its output is quantized softmax.
        ByteBuffer input = ByteBuffer.allocateDirect(INPUT_SIZE).order(ByteOrder.nativeOrder());
        input.put(pixels).rewind();
        byte[][] output = new byte[1][LABEL_COUNT];
        Interpreter.Options options = new Interpreter.Options().setNumThreads(2);
        try (AssetFileDescriptor model = assets.openFd(MODEL_PATH);
             FileInputStream file = model.createInputStream();
             Interpreter interpreter = new Interpreter(file.getChannel().map(
                 FileChannel.MapMode.READ_ONLY, model.getStartOffset(), model.getDeclaredLength()), options)) {
            interpreter.run(input, output);

            int best = 0;
            for (int index = 1; index < LABEL_COUNT; index++) {
                if ((output[0][index] & 0xFF) > (output[0][best] & 0xFF)) best = index;
            }
            var quantization = interpreter.getOutputTensor(0).quantizationParams();
            double score = ((output[0][best] & 0xFF) - quantization.getZeroPoint()) * quantization.getScale();
            return new JSObject().put("label", labelAt(assets, best)).put("score", score);
        }
    }

    private static String labelAt(AssetManager assets, int index) throws IOException {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(assets.open(LABELS_PATH), StandardCharsets.UTF_8))) {
            for (int line = 0; line <= index; line++) {
                String label = reader.readLine();
                if (label == null) break;
                if (line == index) return label;
            }
        }
        throw new IOException("The classifier label is missing.");
    }
}
