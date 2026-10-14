import base64
import unittest
from io import BytesIO

from PIL import Image

from backend.processing import decode_input, encode_mask


def input_image(size=(4, 3), format="JPEG"):
    buffer = BytesIO()
    Image.new("RGB", size, "white").save(buffer, format=format)
    return {"image_base64": base64.b64encode(buffer.getvalue()).decode("ascii")}


class ContractTests(unittest.TestCase):
    def test_decodes_jpeg_and_preserves_dimensions(self):
        image = decode_input(input_image())
        self.assertEqual(image.size, (4, 3))
        self.assertEqual(image.mode, "RGB")

    def test_rejects_invalid_inputs_before_model_inference(self):
        for payload in ({}, [], {"image_base64": "bad!"}, input_image((1025, 1)), input_image(format="PNG")):
            with self.subTest(payload_type=type(payload)):
                with self.assertRaises(ValueError):
                    decode_input(payload)

    def test_mask_round_trip_preserves_soft_coverage(self):
        mask = Image.new("L", (3, 1))
        mask.putdata([0, 128, 255])
        result = encode_mask(mask, (3, 1))
        with Image.open(BytesIO(base64.b64decode(result["mask_base64"]))) as decoded:
            self.assertEqual([decoded.getpixel((x, 0)) for x in range(3)], [0, 128, 255])
            self.assertEqual(decoded.mode, "L")
        self.assertEqual(result["mask_channel"], "luminance")
        self.assertEqual(result["mask_mime"], "image/png")

    def test_rejects_unexpected_model_output_dimensions(self):
        with self.assertRaises(ValueError):
            encode_mask(Image.new("L", (1, 1)), (3, 1))


if __name__ == "__main__":
    unittest.main()
