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


if __name__ == "__main__":
    unittest.main()
