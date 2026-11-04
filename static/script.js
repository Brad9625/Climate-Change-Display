
fetch("/api/climate-data")
    .then(response => {
        if (!response.ok) {
            throw new Error("Failed to retrieve climate data");
        }

        return response.json();
    })
    .then(data => {

        // -----------------------------
        // TEMPERATURE CHART
        // -----------------------------

        const temperatures = data.temperature;

        const filteredTemperatures = temperatures.filter(
            record => record.Year >= 1970
        );

        const years = filteredTemperatures.map(
            record => record.Year
        );

        const temperatureValues = filteredTemperatures.map(
            record => record.Temperature_Anomaly
        );

        new Chart(document.getElementById("temperatureChart"), {
            type: "line",

            data: {
                labels: years,

                datasets: [{
                    label: "Global Temperature Anomaly (°C)",
                    data: temperatureValues,
                    borderWidth: 2,
                    tension: 0.2
                }]
            },

            options: {
                responsive: true
            }
        });


        // -----------------------------
        // CO2 EMISSIONS CHART
        // -----------------------------

        const emissions = data.emissions;

        // Find all available countries
        const countries = [...new Set(
            emissions.map(record => record.Country)
        )].filter(Boolean).sort();

        // Get the dropdown
        const countrySelect = document.getElementById("countrySelect");

        // Add countries to dropdown
        countrySelect.innerHTML = "";

        countries.forEach(country => {
            const option = document.createElement("option");

            option.value = country;
            option.textContent = country;

            countrySelect.appendChild(option);
        });

        // Create the emissions chart
        const emissionsChart = new Chart(
            document.getElementById("emissionsChart"),
            {
                type: "line",

                data: {
                    labels: [],
                    datasets: [{
                        label: "CO₂ emissions per person (tonnes CO₂e)",
                        data: [],
                        borderWidth: 2,
                        tension: 0.2
                    }]
                },

                options: {
                    responsive: true
                }
            }
        );


        // Function to update emissions chart
        function updateEmissionsChart() {

            const selectedCountry = countrySelect.value;

            const countryData = emissions.filter(
                record => record.Country === selectedCountry
            );

            countryData.sort(
                (a, b) => a.Year - b.Year
            );

            emissionsChart.data.labels = countryData.map(
                record => record.Year
            );

            emissionsChart.data.datasets[0].data = countryData.map(
                record => record.CO2_Emissions
            );

            emissionsChart.update();
        }

        // Update chart when a country is selected
        countrySelect.addEventListener(
            "change",
            updateEmissionsChart
        );

        // Helper function to format numbers
        function formatNumber(value) {
            return Number(value).toFixed(2);
        }

        // Get valid global temperature records from 1970 onwards
        const validTemperatures = data.temperature
            .filter(record =>
                record.Year >= 1970 &&
                record.Temperature_Anomaly !== null &&
                Number.isFinite(Number(record.Temperature_Anomaly))
            )
            .sort((a, b) => a.Year - b.Year);

        // Get the earliest and latest temperature records
        const firstTemperature = validTemperatures[0];
        const latestTemperature =
            validTemperatures[validTemperatures.length - 1];

        // Display latest global temperature
        document.getElementById("latestTemperature").textContent =
            firstTemperature
                ? `${formatNumber(latestTemperature.Temperature_Anomaly)} °C`
                : "No data";

        // Calculate temperature change since 1970
        const temperatureDifference =
            Number(latestTemperature?.Temperature_Anomaly) -
            Number(firstTemperature?.Temperature_Anomaly);

        document.getElementById("temperatureChange").textContent =
            firstTemperature
                ? `${temperatureDifference >= 0 ? "+" : ""}${formatNumber(temperatureDifference)} °C`
                : "No data";


        // Update emissions summary cards for the selected country
        function updateEmissionsSummary() {

            const selectedCountry = countrySelect.value;

            const countryEmissions = data.emissions
                .filter(record =>
                    record.Country === selectedCountry &&
                    record.Year >= 1970 &&
                    record.CO2_Emissions !== null &&
                    Number.isFinite(Number(record.CO2_Emissions))
                )
                .sort((a, b) => a.Year - b.Year);

            if (countryEmissions.length === 0) {
                document.getElementById("latestEmissions").textContent =
                    "No data";

                document.getElementById("emissionsChange").textContent =
                    "No data";

                return;
            }

            const firstEmission = countryEmissions[0];

            const latestEmission =
                countryEmissions[countryEmissions.length - 1];

            // Display latest emissions
            document.getElementById("latestEmissions").textContent =
                `${formatNumber(latestEmission.CO2_Emissions)} tonnes`;

            // Calculate emissions change since the first available year
            const emissionsDifference =
                Number(latestEmission.CO2_Emissions) -
                Number(firstEmission.CO2_Emissions);

            document.getElementById("emissionsChange").textContent =
                `${emissionsDifference >= 0 ? "+" : ""}${formatNumber(emissionsDifference)} tonnes`;
        }


        // ------------------------------------
        // HISTORICAL CLIMATE ANALYSIS
        // ------------------------------------

        // Convert finite, available observations to numeric year/value pairs.
        function validObservations(records, yearKey, valueKey) {
            return records
                .filter(record =>
                    record[yearKey] !== null && record[yearKey] !== undefined && record[yearKey] !== "" &&
                    record[valueKey] !== null && record[valueKey] !== undefined && record[valueKey] !== ""
                )
                .map(record => ({
                    year: Number(record[yearKey]),
                    value: Number(record[valueKey])
                }))
                .filter(record =>
                    Number.isInteger(record.year) &&
                    record.year >= 1970 &&
                    Number.isFinite(record.value)
                )
                .sort((a, b) => a.year - b.year);
        }

        // Ordinary least squares slope against calendar year, in value units/year.
        function linearTrend(observations) {
            if (observations.length < 2) return null;

            const meanYear = observations.reduce((sum, item) => sum + item.year, 0) / observations.length;
            const meanValue = observations.reduce((sum, item) => sum + item.value, 0) / observations.length;
            let covarianceNumerator = 0;
            let yearVariance = 0;

            observations.forEach(item => {
                const yearDifference = item.year - meanYear;
                covarianceNumerator += yearDifference * (item.value - meanValue);
                yearVariance += yearDifference * yearDifference;
            });

            return yearVariance === 0 ? null : covarianceNumerator / yearVariance;
        }

        // Pearson correlation for paired, same-year observations.
        function pearsonCorrelation(pairs) {
            if (pairs.length < 2) return null;

            const meanX = pairs.reduce((sum, pair) => sum + pair.temperature, 0) / pairs.length;
            const meanY = pairs.reduce((sum, pair) => sum + pair.emissions, 0) / pairs.length;
            let crossDeviation = 0;
            let xVariance = 0;
            let yVariance = 0;

            pairs.forEach(pair => {
                const dx = pair.temperature - meanX;
                const dy = pair.emissions - meanY;
                crossDeviation += dx * dy;
                xVariance += dx * dx;
                yVariance += dy * dy;
            });

            if (xVariance === 0 || yVariance === 0) return null;
            return crossDeviation / Math.sqrt(xVariance * yVariance);
        }

        function updateClimateAnalysis() {
            const temperatureObservations = validObservations(
                data.temperature, "Year", "Temperature_Anomaly"
            );
            const temperatureSlope = linearTrend(temperatureObservations);
            const temperatureYears = temperatureObservations.length;

            document.getElementById("temperatureAnalysis").textContent =
                temperatureSlope === null
                    ? `A linear temperature trend cannot be calculated: at least two valid annual observations are required (available: ${temperatureYears}).`
                    : `Across ${temperatureYears} available annual observations (${temperatureObservations[0].year}–${temperatureObservations[temperatureYears - 1].year}), the fitted linear trend in global annual temperature anomalies is ${temperatureSlope >= 0 ? "+" : ""}${temperatureSlope.toFixed(4)} °C/year.`;

            const selectedCountry = countrySelect.value;
            const emissionsObservations = validObservations(
                data.emissions.filter(record => record.Country === selectedCountry),
                "Year", "CO2_Emissions"
            );
            const emissionsSlope = linearTrend(emissionsObservations);
            const emissionsYears = emissionsObservations.length;

            document.getElementById("emissionsAnalysis").textContent =
                emissionsSlope === null
                    ? `A linear CO₂-per-capita trend cannot be calculated for ${selectedCountry || "the selected country"}: at least two valid annual observations are required (available: ${emissionsYears}).`
                    : `Across ${emissionsYears} available annual observations (${emissionsObservations[0].year}–${emissionsObservations[emissionsYears - 1].year}), the fitted linear trend in ${selectedCountry}'s CO₂ emissions per person is ${emissionsSlope >= 0 ? "+" : ""}${emissionsSlope.toFixed(4)} tonnes/person/year.`;

            const emissionsByYear = new Map(
                emissionsObservations.map(item => [item.year, item.value])
            );
            const pairedObservations = temperatureObservations
                .filter(item => emissionsByYear.has(item.year))
                .map(item => ({
                    year: item.year,
                    temperature: item.value,
                    emissions: emissionsByYear.get(item.year)
                }));
            const correlation = pearsonCorrelation(pairedObservations);
            const pairCount = pairedObservations.length;

            let comparisonMessage;
            if (correlation === null) {
                comparisonMessage =
                    `Pearson correlation cannot be calculated for ${selectedCountry || "the selected country"}: at least two same-year pairs with variation in both measures are required. There are ${pairCount} valid overlapping years. `;
            } else {
                comparisonMessage =
                    `For ${selectedCountry}, Pearson correlation between global annual temperature anomalies and country-level CO₂ emissions per person is r = ${correlation.toFixed(3)} (n = ${pairCount} matched years, ${pairedObservations[0].year}–${pairedObservations[pairCount - 1].year}). `;
            }
            comparisonMessage +=
                "Correlation does not imply causation. This comparison pairs a global temperature measure with one country's emissions, so the geographic scales differ; shared time trends and other factors can also affect the association.";
            document.getElementById("comparisonAnalysis").textContent = comparisonMessage;
        }

        countrySelect.addEventListener("change", updateClimateAnalysis);
        updateClimateAnalysis();
        document.getElementById("data-status").textContent =
            "Climate data successfully loaded!";

    })
    .catch(error => {

        console.error("Error:", error);

        document.getElementById("data-status").textContent =
            "Unable to load climate data.";

    });
