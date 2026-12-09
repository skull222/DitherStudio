use dither_engine::{Palette, DitherError};

#[test]
fn test_median_cut_quantization_sizes() {
    // Generate a test gradient / color sample list
    let mut pixels = Vec::new();
    for r in (0..255).step_by(16) {
        for g in (0..255).step_by(16) {
            pixels.push([r as u8, g as u8, 128u8]);
        }
    }

    // Test 3 colors
    let p3 = Palette::median_cut(&pixels, 3);
    assert_eq!(p3.len(), 3);

    // Test 4 colors
    let p4 = Palette::median_cut(&pixels, 4);
    assert_eq!(p4.len(), 4);

    // Test 8 colors
    let p8 = Palette::median_cut(&pixels, 8);
    assert_eq!(p8.len(), 8);

    // Test 16 colors
    let p16 = Palette::median_cut(&pixels, 16);
    assert_eq!(p16.len(), 16);
}
