
import requests
import pandas as pd


def get_emissions_data():

    # World Bank CO2 emissions API
    url = (
        "https://api.worldbank.org/v2/country/all/"
        "indicator/EN.GHG.CO2.PC.CE.AR5"
    )

    parameters = {
        "format": "json",
        "date": "1970:2024",
        "per_page": 20000
    }

    try:

        print("Connecting to World Bank API...")

        # Retrieve API data
        response = requests.get(
            url,
            params=parameters,
            timeout=30
        )

        response.raise_for_status()

        
        data = response.json()

        print("Successfully connected to World Bank!")

        # Check the API response
        print("\nChecking API response...")

        if not isinstance(data, list) or len(data) < 2:

            print("Unexpected API response:")
            print(data)

            return None

        # Check whether records exist
        if data[1] is None:

            print("No emissions records were returned.")

            print("API response details:")
            print(data[0])

            return None

        # Extract records
        records = data[1]

        print("Successfully retrieved emissions records!")

        # Convert to DataFrame
        df = pd.DataFrame(records)

        # Extract the country name from the API's dictionary
        df["country"] = df["country"].apply(
            lambda x: x["value"] if isinstance(x, dict) else x
        )

        # Extract useful information
        df = df[[
            "country",
            "countryiso3code",
            "date",
            "value"
        ]]

        # Rename columns
        df = df.rename(columns={
            "country": "Country",
            "countryiso3code": "Country_Code",
            "date": "Year",
            "value": "CO2_Emissions",
            "region": "Region"
        })

        # Convert values into numeric data
        df["Year"] = pd.to_numeric(df["Year"])
        df["CO2_Emissions"] = pd.to_numeric(
            df["CO2_Emissions"],
            errors="coerce"
        )

        # Remove records without an emissions value
        df = df.dropna(subset=["CO2_Emissions"])

        # Remove records without a country code
        df = df.dropna(subset=["Country_Code"])

        # Sort by country and year
        df = df.sort_values(
            ["Country", "Year"]
        )

        print("\nHISTORICAL CO2 EMISSIONS")
        print("------------------------")

        print(df[[
            "Country",
            "Year",
            "CO2_Emissions"
        ]].head(20).to_string(index=False))

        print("\nData successfully retrieved!")
        print("Total records:", len(df))

        return df

    except requests.exceptions.RequestException as error:
        print("API connection error:", error)

    except (ValueError, KeyError, TypeError, IndexError) as error:
        print("Data processing error:", error)

    return None


def get_total_emissions_data():

    # World Bank total CO2 emissions indicator
    url = (
        "https://api.worldbank.org/v2/country/all/"
        "indicator/EN.GHG.CO2.MT.CE.AR5"
    )

    parameters = {
        "format": "json",
        "date": "1970:2024",
        "per_page": 20000
    }

    try:
        print("Connecting to World Bank total emissions API...")

        response = requests.get(
            url,
            params=parameters,
            timeout=30
        )

        response.raise_for_status()

        data = response.json()

        if not isinstance(data, list) or len(data) < 2 or data[1] is None:
            print("No total emissions records returned.")
            return None

        df = pd.DataFrame(data[1])

        # Extract country names
        df["country"] = df["country"].apply(
            lambda x: x["value"] if isinstance(x, dict) else x
        )

        # Keep useful columns
        df = df[[
            "country",
            "countryiso3code",
            "date",
            "value"
        ]]

        # Rename columns
        df = df.rename(columns={
            "country": "Country",
            "countryiso3code": "Country_Code",
            "date": "Year",
            "value": "Total_CO2_Emissions"
        })

        # Convert values
        df["Year"] = pd.to_numeric(df["Year"], errors="coerce")

        df["Total_CO2_Emissions"] = pd.to_numeric(
            df["Total_CO2_Emissions"],
            errors="coerce"
        )

        # Remove missing records and regional aggregates
        df = df.dropna(subset=[
            "Year",
            "Total_CO2_Emissions"
        ])

        df = df[
            df["Country_Code"].astype(str).str.len() == 3
        ]

        df = df.sort_values(["Country", "Year"])

        print("Total emissions successfully retrieved!")
        print("Total records:", len(df))

        return df

    except requests.exceptions.RequestException as error:
        print("API connection error:", error)

    except (ValueError, KeyError, TypeError, IndexError) as error:
        print("Data processing error:", error)

    return None



