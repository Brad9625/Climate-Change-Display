
from flask import Flask, jsonify, render_template

# Import our data retrieval functions
from api.api_temperature import get_temperature_data
from api.api_emissions import get_emissions_data

app = Flask(__name__)


# Homepage
@app.route("/")
def home():
    return render_template("index.html")


# API route for climate data
@app.route("/api/climate-data")
def climate_data():

    # Retrieve both datasets
    temperature_data = get_temperature_data()
    emissions_data = get_emissions_data()

    # Check that both datasets were retrieved
    if temperature_data is None or emissions_data is None:
        return jsonify({
            "error": "Unable to retrieve climate data"
        }), 500

    # Convert the DataFrames into JSON-friendly records
    return jsonify({
        "temperature": temperature_data.to_dict(orient="records"),
        "emissions": emissions_data.to_dict(orient="records")
    })


if __name__ == "__main__":
    app.run(debug=True)


