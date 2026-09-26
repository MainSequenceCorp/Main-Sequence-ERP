import unittest
from decimal import Decimal
from normalization import source_id, decimal_money, mapped_boolean, aware_timestamp, source_row_key, formula_safe_csv_cell

class NormalizationTests(unittest.TestCase):
    def test_large_source_id(self):
        self.assertEqual(source_id(900719925474099312345), "900719925474099312345")
    def test_no_float_source_id(self):
        with self.assertRaises(ValueError): source_id(1.0)
    def test_no_bool_source_id(self):
        with self.assertRaises(ValueError): source_id(True)
    def test_exact_money(self):
        self.assertEqual(decimal_money("4500.50"), "4500.50")
        self.assertEqual(decimal_money(Decimal("0.0001")), "0.0001")
    def test_money_rejections(self):
        for value in (4500.5, True, "-1", "1.00001", "1e3", "10000000000000000", "NaN"):
            with self.subTest(value=value), self.assertRaises(ValueError): decimal_money(value)
    def test_false_is_false(self):
        self.assertIs(mapped_boolean("FALSE", {"false": False}), False)
        self.assertIs(mapped_boolean(False, {}), False)
    def test_unmapped_boolean(self):
        with self.assertRaises(ValueError): mapped_boolean("maybe", {})
    def test_timestamp(self):
        self.assertEqual(aware_timestamp("2026-09-22T10:00:00+02:00"), "2026-09-22T08:00:00Z")
    def test_naive_date_rejected(self):
        with self.assertRaises(ValueError): aware_timestamp("2026-09-22T10:00:00")
    def test_same_file_row_key(self):
        self.assertEqual(source_row_key("a"*64, "/notes/0"), source_row_key("a"*64, "/notes/0"))
        self.assertNotEqual(source_row_key("a"*64, "/notes/0"), source_row_key("b"*64, "/notes/0"))
    def test_csv_formula(self):
        self.assertEqual(formula_safe_csv_cell("=HYPERLINK(\"x\")"), "'=HYPERLINK(\"x\")")
        self.assertEqual(formula_safe_csv_cell("normal"), "normal")
        self.assertEqual(formula_safe_csv_cell(False), "False")

if __name__ == "__main__": unittest.main()
