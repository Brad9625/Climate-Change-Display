
from flask import Flask, jsonify, render_template

from api.api_temperature import get_temperature_data

from api.api_emissions import (
    get_emissions_data,
    get_total_emissions_data
)

app = Flask(__name__)


# Homepage
@app.route("/")
def home():
    return render_template("index.html")


# Climate data API
@app.route("/api/climate-data")
def climate_data():

    # Retrieve all three datasets
    temperature_data = get_temperature_data()
    emissions_data = get_emissions_data()
    total_emissions_data = get_total_emissions_data()

    # Check that all datasets were retrieved
    if (
        temperature_data is None
        or emissions_data is None
        or total_emissions_data is None
    ):
        return jsonify({
            "error": "Unable to retrieve climate data"
        }), 500

    # Return all datasets as JSON
    return jsonify({
        "temperature": temperature_data.to_dict(orient="records"),

        "emissions": emissions_data.to_dict(orient="records"),

        "total_emissions": total_emissions_data.to_dict(
            orient="records"
        )
    })


if __name__ == "__main__":
    app.run(debug=True)
