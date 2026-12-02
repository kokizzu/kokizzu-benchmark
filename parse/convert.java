import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

class Convert {
    static final int COUNT = 10000;
    static final int BATCHES = 16;

    public static void main(String[] args) throws IOException {
        List<String> rows = Files.readAllLines(Path.of("data/conversions.tsv"));
        if (rows.size() != COUNT) throw new IllegalStateException("wrong conversion input size");
        int[] values32 = new int[COUNT];
        long[] values64 = new long[COUNT];
        int[] scaled = new int[COUNT];
        for (int i = 0; i < COUNT; i++) {
            String[] fields = rows.get(i).split("\t");
            if (fields.length != 3) throw new IllegalArgumentException("bad conversion row");
            values32[i] = Integer.parseInt(fields[0]);
            values64[i] = Long.parseLong(fields[1]);
            scaled[i] = Integer.parseInt(fields[2]);
        }

        String[] text32 = new String[COUNT], text64 = new String[COUNT];
        String[] textf32 = new String[COUNT], textf64 = new String[COUNT];
        long chars32 = 0, chars64 = 0, charsf32 = 0, charsf64 = 0;
        long sum32 = 0, sum64 = 0, sumf32 = 0, sumf64 = 0;
        for (int batch = 0; batch < BATCHES; batch++) {
        chars32 = chars64 = charsf32 = charsf64 = 0;
        sum32 = sum64 = sumf32 = sumf64 = 0;
        for (int i = 0; i < COUNT; i++) {
            text32[i] = Integer.toString(values32[i]);
            text64[i] = Long.toString(values64[i]);
            float f32 = (float) scaled[i] / 100000.0f;
            double f64 = (double) scaled[i] / 100000.0;
            textf32[i] = String.format(Locale.ROOT, "%.5f", f32);
            textf64[i] = String.format(Locale.ROOT, "%.5f", f64);
            chars32 += text32[i].length(); chars64 += text64[i].length();
            charsf32 += textf32[i].length(); charsf64 += textf64[i].length();
        }
        for (int i = 0; i < COUNT; i++) {
            int p32 = Integer.parseInt(text32[i]);
            long p64 = Long.parseLong(text64[i]);
            float pf32 = Float.parseFloat(textf32[i]);
            double pf64 = Double.parseDouble(textf64[i]);
            sum32 += p32; sum64 += p64;
            sumf32 += (long) (pf32 * 100000.0f + 0.5f);
            sumf64 += (long) (pf64 * 100000.0 + 0.5);
        }
        }
        System.out.printf(Locale.ROOT, "i32_chars=%d i32_sum=%d i64_chars=%d i64_sum=%d f32_chars=%d f32_scaled_sum=%d f64_chars=%d f64_scaled_sum=%d%n", chars32, sum32, chars64, sum64, charsf32, sumf32, charsf64, sumf64);
    }
}
