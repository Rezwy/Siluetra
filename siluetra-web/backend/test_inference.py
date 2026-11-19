import unittest
from types import SimpleNamespace
import numpy as np
from PIL import Image
from backend.inference import predict_mask


class FakeSession:
    def __init__(self, output):
        self.output = output
        self.tensor = None

    def get_inputs(self):
        return [SimpleNamespace(name="image")]

    def run(self, names, inputs):
        self.tensor = inputs["image"]
        return [self.output]


class InferenceTests(unittest.TestCase):
    def test_normalization_matches_reference_and_uniform_output_is_safe(self):
        session = FakeSession(np.zeros((1, 1, 1024, 1024), dtype=np.float32))
        mask = predict_mask(Image.new("RGB", (1024, 1024), "white"), session)
        self.assertEqual(session.tensor.shape, (1, 3, 1024, 1024))
        self.assertEqual(session.tensor.dtype, np.float32)
        np.testing.assert_allclose(session.tensor[0, :, 0, 0], [(1 - .485) / .229, (1 - .456) / .224, (1 - .406) / .225], rtol=1e-6)
        self.assertEqual(mask.size, (1024, 1024))
        self.assertEqual(mask.getextrema(), (0, 0))

    def test_letterbox_preserves_aspect_ratio_and_target_dimensions(self):
        session = FakeSession(np.zeros((1, 1, 1024, 1024), dtype=np.float32))
        mask = predict_mask(Image.new("RGB", (1600, 900), "white"), session)
        self.assertEqual(session.tensor.shape, (1, 3, 1024, 1024))
        self.assertEqual(mask.size, (1600, 900))

    def test_soft_mask_keeps_grayscale_coverage_and_original_dimensions(self):
        logits = np.broadcast_to(np.linspace(-5, 5, 1024, dtype=np.float32), (1, 1, 1024, 1024)).copy()
        mask = predict_mask(Image.new("RGB", (1024, 12), "white"), FakeSession(logits))
        self.assertEqual(mask.mode, "L")
        self.assertEqual(mask.size, (1024, 12))
        self.assertEqual(mask.getextrema(), (0, 255))
        self.assertGreater(mask.getpixel((512, 5)), 50)
        self.assertLess(mask.getpixel((512, 5)), 200)

    def test_rejects_nonfinite_model_output(self):
        output = np.full((1, 1, 1024, 1024), np.nan, dtype=np.float32)
        with self.assertRaisesRegex(ValueError, "non-finite"):
            predict_mask(Image.new("RGB", (2, 2), "black"), FakeSession(output))

    def test_uncertain_background_colored_patch_attached_to_subject_is_removed(self):
        pixels = np.full((1024, 1024, 3), 255, dtype=np.uint8)
        pixels[300:700, 300:700] = (200, 30, 30)          # subjek merah
        pixels[300:700, 700:1024] = (120, 180, 235)       # patch langit menempel ke subjek & tepi kanan
        coverage = np.full((1024, 1024), 0.02, dtype=np.float32)
        coverage[300:700, 300:700] = 0.98
        coverage[300:700, 700:1024] = 0.4                 # model ragu pada patch
        logits = np.log(coverage / (1.0 - coverage)).astype(np.float32).reshape(1, 1, 1024, 1024)

        mask = predict_mask(Image.fromarray(pixels), FakeSession(logits))

        self.assertGreater(mask.getpixel((500, 500)), 250)
        self.assertEqual(mask.getpixel((900, 500)), 0)
        self.assertEqual(mask.getpixel((100, 100)), 0)

    def test_uncertain_patch_with_subject_like_color_is_kept(self):
        pixels = np.full((1024, 1024, 3), 255, dtype=np.uint8)
        pixels[300:700, 300:700] = (200, 30, 30)
        pixels[300:700, 700:850] = (190, 40, 40)          # warna subjek, bukan warna latar
        coverage = np.full((1024, 1024), 0.02, dtype=np.float32)
        coverage[300:700, 300:700] = 0.98
        coverage[300:700, 700:850] = 0.4
        logits = np.log(coverage / (1.0 - coverage)).astype(np.float32).reshape(1, 1, 1024, 1024)

        mask = predict_mask(Image.fromarray(pixels), FakeSession(logits))

        self.assertGreater(mask.getpixel((780, 500)), 30)

    def test_white_subject_on_white_background_is_not_eroded(self):
        pixels = np.full((1024, 1024, 3), 255, dtype=np.uint8)
        coverage = np.full((1024, 1024), 0.02, dtype=np.float32)
        coverage[300:700, 300:700] = 0.97
        coverage[300:700, 700:850] = 0.4
        logits = np.log(coverage / (1.0 - coverage)).astype(np.float32).reshape(1, 1, 1024, 1024)

        mask = predict_mask(Image.fromarray(pixels), FakeSession(logits))

        self.assertGreater(mask.getpixel((500, 500)), 250)
        self.assertGreater(mask.getpixel((780, 500)), 30)


if __name__ == "__main__":
    unittest.main()
