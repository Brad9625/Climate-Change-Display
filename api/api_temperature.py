
import requests
import pandas as pd
from io import StringIO


def get_temperature_data():

    # NASA global temperature dataset
    url = "https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv"

    try:
        print("Connecting to NASA...")

        # Retrieve the CSV file
        response = requests.get(url, timeout=30)

        # Check for connection errors
        response.raise_for_status()

        print("Successfully connected to NASA!")

        # Read the CSV data
        data = pd.read_csv(
            StringIO(response.text),
            skiprows=1,
            na_values=["***"]
        )

        # Keep data from 1950 onwards
        data["Year"] = pd.to_numeric(data["Year"])

        data = data[data["Year"] >= 1950].copy()

        # Keep only complete annual temperature records
        data["J-D"] = pd.to_numeric(data["J-D"], errors="coerce")

        data = data.dropna(subset=["J-D"])

        # Rename columns
        data = data.rename(columns={
            "J-D": "Temperature_Anomaly"
        })

        print("\nHISTORICAL GLOBAL TEMPERATURE DATA")
        print("----------------------------------")

        print(data[["Year", "Temperature_Anomaly"]].to_string(index=False))

        print("\nData successfully retrieved!")
        print("Number of years:", len(data))

        return data

    except requests.exceptions.RequestException as error:
        print("API connection error:", error)

    except Exception as error:
        print("Data processing error:", error)

    return None



