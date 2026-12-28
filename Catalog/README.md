# Offline food catalog

`Foods.db` is a read-only SQLite FTS5 index bundled with the iPhone app and used by the local browser preview. It contains public food data. Personal meal entries stay in the existing journal.

## Sources

- U.S. Department of Agriculture, Agricultural Research Service. [FoodData Central](https://fdc.nal.usda.gov/download-datasets/) supplies ingredients, prepared foods, packaged products and measured portions. The USDA publishes its data in the [public domain](https://fdc.nal.usda.gov/api-guide/). Numeric codes are FDC IDs.
- Vijayakumar A, Dubasi HB, Awasthi A and Jaacks LM. [Indian Nutrient Databank](https://www.anuvaad.org.in/indian-nutrient-databank/), November 2024. See [Development of an Indian Food Composition Database](https://doi.org/10.1016/j.cdnut.2024.103790). Letter-prefixed codes are INDB recipe IDs.

Each row stores reported kcal and grams of protein, carbohydrate and fat per 100 g, or per 100 mL for products labeled by volume. For INDB recipes, a serving's weight is estimated from its energy divided by the energy per 100 g, multiplied by 100. Recipes and product formulations vary. Check the package or adjust the values before saving.

The importer keeps complete nutrient records, removes duplicate names, filters implausible values, simplifies selected names and adds common search terms. It prioritizes staples, then other short names and packaged products. Branded coverage is mainly U.S. labels. The catalog is a snapshot.

## Rebuild

The app and preview work with the checked-in database. To refresh it, download these four files into one directory and save them under the names shown.

| Local filename | Download |
| --- | --- |
| `sr_legacy.zip` | [USDA SR Legacy, April 2018](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip) |
| `survey.zip` | [USDA FNDDS 2021–2023](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_csv_2024-10-31.zip) |
| `branded.zip` | [USDA Branded Foods, October 2026](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_branded_food_csv_2026-10-29.zip) |
| `indb.xlsx` | [Anuvaad INDB 2024.11](https://www.anuvaad.org.in/wp-content/uploads/2020/07/Anuvaad_INDB_2024.11.xlsx) |

Run `python3 scripts/build-foods.py /path/to/downloads` from the repository root with a Python 3 installation that includes SQLite FTS5. Restart the preview or rebuild the app to pick up the new catalog.
