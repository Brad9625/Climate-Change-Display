
fetch("/api/climate-data")
    .then(response => {
        if (!response.ok) {
            throw new Error("Failed to retrieve climate data");
        }
        return response.json();
    })
    .then(data => {

        // ==================================
        // LOAD DATA
        // ==================================

        const temperatures = data.temperature || [];
        const emissions = data.emissions || [];
        const totalEmissions = data.total_emissions || [];

        // TEMPORARY DEBUGGING
        console.log(
            "EMISSIONS SAMPLE:",
            JSON.stringify(emissions.slice(0, 3), null, 2)
        );

        console.log(
            "AGGREGATE SAMPLE:",
            JSON.stringify(
                emissions.filter(record =>
                    /world|income|euro area|asia|africa|caribbean|european union|median/i
                        .test(record.Country || "")
                ).slice(0, 10),
                null,
                2
            )
        );

        if (!totalEmissions.length) {
            throw new Error("No total emissions data was returned.");
        }

        // ==================================
        // HELPER FUNCTIONS
        // ==================================

        function formatNumber(value) {
            return Number(value).toFixed(2);
        }

        function validObservations(records, yearKey, valueKey) {
            return records
                .filter(record =>
                    record[yearKey] !== null &&
                    record[yearKey] !== undefined &&
                    record[yearKey] !== "" &&
                    record[valueKey] !== null &&
                    record[valueKey] !== undefined &&
                    record[valueKey] !== ""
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

        // ==================================
        // TEMPERATURE CHART
        // ==================================

        const filteredTemperatures = temperatures.filter(
            record =>
                Number(record.Year) >= 1970 &&
                record.Temperature_Anomaly !== null &&
                Number.isFinite(Number(record.Temperature_Anomaly))
        );

        new Chart(
            document.getElementById("temperatureChart"),
            {
                type: "line",
                data: {
                    labels: filteredTemperatures.map(
                        record => record.Year
                    ),
                    datasets: [{
                        label: "Global Temperature Anomaly (°C)",
                        data: filteredTemperatures.map(
                            record => record.Temperature_Anomaly
                        ),
                        borderWidth: 2,
                        tension: 0.2
                    }]
                },
                options: {
                    responsive: true
                }
            }
        );

        // ==================================
        // COUNTRY DROPDOWN
        // ==================================

        const countries = [...new Set(
            emissions.map(record => record.Country)
        )].filter(Boolean).sort();

        const countrySelect =
            document.getElementById("countrySelect");

        countrySelect.innerHTML = "";

        countries.forEach(country => {
            const option = document.createElement("option");
            option.value = country;
            option.textContent = country;
            countrySelect.appendChild(option);
        });

        // ==================================
        // PER PERSON EMISSIONS CHART
        // ==================================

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

        function updateEmissionsChart() {
            const selectedCountry = countrySelect.value;

            const countryData = emissions.filter(
                record =>
                    record.Country === selectedCountry &&
                    Number(record.Year) >= 1970 &&
                    record.CO2_Emissions !== null &&
                    Number.isFinite(Number(record.CO2_Emissions))
            );

            countryData.sort(
                (a, b) => Number(a.Year) - Number(b.Year)
            );

            emissionsChart.data.labels = countryData.map(
                record => record.Year
            );

            emissionsChart.data.datasets[0].data =
                countryData.map(
                    record => record.CO2_Emissions
                );

            emissionsChart.update();
        }

        // ==================================
        // BUBBLE CHART DATA PREPARATION
        // ==================================

        const perPersonLookup = new Map();
        const totalLookup = new Map();

        emissions.forEach(record => {
            const key = `${record.Country}_${record.Year}`;
            const value = Number(record.CO2_Emissions);

            if (
                record.Country &&
                Number(record.Year) >= 1970 &&
                Number.isFinite(value) &&
                value > 0
            ) {
                perPersonLookup.set(key, value);
            }
        });

        totalEmissions.forEach(record => {
            const key = `${record.Country}_${record.Year}`;
            const value = Number(record.Total_CO2_Emissions);

            if (
                record.Country &&
                Number(record.Year) >= 1970 &&
                Number.isFinite(value) &&
                value > 0
            ) {
                totalLookup.set(key, value);
            }
        });

        // ==================================
        // FILTER OUT WORLD BANK AGGREGATES
        // ==================================

        // This is the ONLY aggregateCodes declaration.
        const aggregateCodes = new Set([
            "WLD", "HIC", "LIC", "LMC", "MIC", "UMC",
            "EAS", "ECS", "LCN", "MEA", "NAC", "SAS",
            "SSA", "ARB", "CSS", "CEB", "EAP", "ECA",
            "EUU", "FCS", "HPC", "IDA", "IDX", "LDC",
            "LTE", "MNA", "OED", "OSS", "PSS", "PST",
            "PRE", "TEA", "TLA", "TMN", "TSA", "TSS"
        ]);

        const aggregateNames = new Set([
            "world",
            "high income",
            "low income",
            "middle income",
            "lower middle income",
            "upper middle income",
            "euro area",
            "european union",
            "east asia & pacific",
            "europe & central asia",
            "latin america & caribbean",
            "middle east & north africa",
            "south asia",
            "sub-saharan africa"
        ]);

        function isActualCountryRecord(record) {
            const name = (record.Country || "")
                .trim()
                .toLowerCase();

            if (!name || aggregateNames.has(name)) {
                return false;
            }

            // Exclude World Bank aggregate region records.
            if (
                record.Region &&
                typeof record.Region === "object" &&
                record.Region.id === "NA"
            ) {
                return false;
            }

            // Exclude known aggregate codes.
            const code = record.Country_Code;

            if (code && aggregateCodes.has(code)) {
                return false;
            }

            return true;
        }


        // ==================================
        // FILTER OUT WORLD BANK AGGREGATES
        // ==================================

        // ISO alpha-3 codes for individual countries.
        // World Bank regional and income-group codes are excluded.
        const validCountryCodes = new Set([
            "AFG", "ALB", "DZA", "AND", "AGO", "ATG", "ARG", "ARM", "AUS", "AUT",
            "AZE", "BHS", "BHR", "BGD", "BRB", "BLR", "BEL", "BLZ", "BEN", "BTN",
            "BOL", "BIH", "BWA", "BRA", "BRN", "BGR", "BFA", "BDI", "CPV", "KHM",
            "CMR", "CAN", "CAF", "TCD", "CHL", "CHN", "COL", "COM", "COG", "COD",
            "CRI", "CIV", "HRV", "CUB", "CYP", "CZE", "DNK", "DJI", "DMA", "DOM",
            "ECU", "EGY", "SLV", "GNQ", "ERI", "EST", "SWZ", "ETH", "FJI", "FIN",
            "FRA", "GAB", "GMB", "GEO", "DEU", "GHA", "GRC", "GRD", "GTM", "GIN",
            "GNB", "GUY", "HTI", "HND", "HUN", "ISL", "IND", "IDN", "IRN", "IRQ",
            "IRL", "ISR", "ITA", "JAM", "JPN", "JOR", "KAZ", "KEN", "KIR", "PRK",
            "KOR", "KWT", "KGZ", "LAO", "LVA", "LBN", "LSO", "LBR", "LBY", "LIE",
            "LTU", "LUX", "MDG", "MWI", "MYS", "MDV", "MLI", "MLT", "MHL", "MRT",
            "MUS", "MEX", "FSM", "MDA", "MCO", "MNG", "MNE", "MAR", "MOZ", "MMR",
            "NAM", "NRU", "NPL", "NLD", "NZL", "NIC", "NER", "NGA", "MKD", "NOR",
            "OMN", "PAK", "PLW", "PAN", "PNG", "PRY", "PER", "PHL", "POL", "PRT",
            "QAT", "ROU", "RUS", "RWA", "KNA", "LCA", "VCT", "WSM", "SMR", "STP",
            "SAU", "SEN", "SRB", "SYC", "SLE", "SGP", "SVK", "SVN", "SLB", "SOM",
            "ZAF", "SSD", "ESP", "LKA", "SDN", "SUR", "SWE", "CHE", "SYR", "TJK",
            "TZA", "THA", "TLS", "TGO", "TON", "TTO", "TUN", "TUR", "TKM", "TUV",
            "UGA", "UKR", "ARE", "GBR", "USA", "URY", "UZB", "VUT", "VEN", "VNM",
            "YEM", "ZMB", "ZWE", "PSE", "XKX", "PRI"
        ]);

        function isActualCountryRecord(record) {
            const code = (record.Country_Code || "").trim().toUpperCase();

            return validCountryCodes.has(code);
        }

        // Build the list using only individual countries.
        const bubbleCountries = [...new Set(
            emissions
                .filter(isActualCountryRecord)
                .map(record => record.Country)
                .filter(Boolean)
        )].filter(country =>
            totalEmissions.some(record =>
                record.Country === country
            )
        ).sort();

        console.log("Countries included in bubble chart:", bubbleCountries);
        console.log("Number of countries:", bubbleCountries.length);


        // ==================================
        // COUNTRY COLOURS
        // ==================================

        const bubbleColours = [
            "#0e7490",
            "#e76f51",
            "#2a9d8f",
            "#e9c46a",
            "#6c63ff",
            "#d65db1",
            "#457b9d",
            "#8ab17d",
            "#f4a261",
            "#9b5de5",
            "#00b4d8",
            "#f15bb5"
        ];

        const countryColours = {};

        bubbleCountries.forEach((country, index) => {
            countryColours[country] =
                bubbleColours[index % bubbleColours.length];
        });

        // ==================================
        // BUILD BUBBLE DATA
        // ==================================

        function getBubbleData(year) {
            const points = [];

            bubbleCountries.forEach(country => {
                const key = `${country}_${year}`;

                const perPerson = perPersonLookup.get(key);
                const total = totalLookup.get(key);

                if (
                    perPerson === undefined ||
                    total === undefined ||
                    perPerson <= 0 ||
                    total <= 0
                ) {
                    return;
                }

                // Population estimate in millions.
                const populationMillions = total / perPerson;

                if (
                    !Number.isFinite(populationMillions) ||
                    populationMillions <= 0
                ) {
                    return;
                }

                // Bubble radius based on population.
                const radius = Math.max(
                    3,
                    Math.min(
                        25,
                        Math.sqrt(populationMillions) * 0.12
                    )
                );

                points.push({
                    x: perPerson,
                    y: total,
                    r: radius,
                    country: country,
                    population: populationMillions,
                    colour: countryColours[country]
                });
            });

            return points;
        }

        // ==================================
        // CREATE BUBBLE CHART
        // ==================================

        const bubbleCanvas =
            document.getElementById("bubbleChart");

        const bubbleChart = new Chart(bubbleCanvas, {
            type: "bubble",

            data: {
                datasets: [{
                    label: "Countries",
                    data: [],
                    backgroundColor: [],
                    borderColor: [],
                    borderWidth: 1
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    legend: {
                        display: false
                    },

                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                const point = context.raw;

                                return [
                                    `Country: ${point.country}`,
                                    `CO₂ per person: ${point.x.toFixed(2)} tonnes`,
                                    `Total CO₂ emissions: ${point.y.toFixed(2)} Mt`,
                                    `Estimated population: ${point.population.toFixed(2)} million`
                                ];
                            }
                        }
                    }
                },

                scales: {
                    x: {
                        type: "logarithmic",

                        title: {
                            display: true,
                            text: "CO₂ emissions per person (tonnes)"
                        },

                        ticks: {
                            callback: function (value) {
                                const exponent =
                                    Math.log10(Number(value));

                                if (
                                    Math.abs(
                                        exponent - Math.round(exponent)
                                    ) > 0.000001
                                ) {
                                    return "";
                                }

                                return Number(value).toLocaleString();
                            }
                        }
                    },

                    y: {
                        type: "logarithmic",

                        title: {
                            display: true,
                            text: "Total CO₂ emissions (million tonnes)"
                        },

                        ticks: {
                            callback: function (value) {
                                const exponent =
                                    Math.log10(Number(value));

                                if (
                                    Math.abs(
                                        exponent - Math.round(exponent)
                                    ) > 0.000001
                                ) {
                                    return "";
                                }

                                return Number(value).toLocaleString();
                            }
                        }
                    }
                }
            }
        });

        // ==================================
        // YEAR SLIDER
        // ==================================

        const yearSlider =
            document.getElementById("yearSlider");

        const selectedYear =
            document.getElementById("selectedYear");

        const playButton =
            document.getElementById("playButton");

        const resetButton =
            document.getElementById("resetButton");

        const firstYear = 1970;
        const lastYear = 2024;

        yearSlider.min = firstYear;
        yearSlider.max = lastYear;
        yearSlider.value = firstYear;

        function updateBubbleChart() {
            const year = Number(yearSlider.value);

            selectedYear.textContent = year;

            const points = getBubbleData(year);

            bubbleChart.data.datasets[0].data = points;

            bubbleChart.data.datasets[0].backgroundColor =
                points.map(point => point.colour + "B3");

            bubbleChart.data.datasets[0].borderColor =
                points.map(point => point.colour);

            bubbleChart.update();
        }

        yearSlider.addEventListener("input", () => {
            stopAnimation();
            updateBubbleChart();
        });

        // ==================================
        // PLAY / PAUSE ANIMATION
        // ==================================

        let animationTimer = null;

        function stopAnimation() {
            if (animationTimer !== null) {
                clearInterval(animationTimer);
                animationTimer = null;
                playButton.textContent = "Play Animation";
            }
        }

        playButton.addEventListener("click", () => {
            if (animationTimer !== null) {
                stopAnimation();
                return;
            }

            if (Number(yearSlider.value) >= lastYear) {
                yearSlider.value = firstYear;
                updateBubbleChart();
            }

            playButton.textContent = "Pause Animation";

            animationTimer = setInterval(() => {
                let currentYear = Number(yearSlider.value);

                if (currentYear >= lastYear) {
                    stopAnimation();
                    return;
                }

                currentYear++;

                yearSlider.value = currentYear;
                updateBubbleChart();

            }, 500);
        });

        resetButton.addEventListener("click", () => {
            stopAnimation();
            yearSlider.value = firstYear;
            updateBubbleChart();
        });

        // ==================================
        // TEMPERATURE SUMMARY CARDS
        // ==================================

        const validTemperatures = temperatures
            .filter(record =>
                Number(record.Year) >= 1970 &&
                record.Temperature_Anomaly !== null &&
                Number.isFinite(Number(record.Temperature_Anomaly))
            )
            .sort((a, b) => Number(a.Year) - Number(b.Year));

        const firstTemperature = validTemperatures[0];

        const latestTemperature =
            validTemperatures[validTemperatures.length - 1];

        document.getElementById("latestTemperature").textContent =
            latestTemperature
                ? `${formatNumber(latestTemperature.Temperature_Anomaly)} °C`
                : "No data";

        const temperatureDifference =
            firstTemperature && latestTemperature
                ? Number(latestTemperature.Temperature_Anomaly) -
                Number(firstTemperature.Temperature_Anomaly)
                : null;

        document.getElementById("temperatureChange").textContent =
            temperatureDifference !== null
                ? `${temperatureDifference >= 0 ? "+" : ""}${formatNumber(temperatureDifference)} °C`
                : "No data";

        // ==================================
        // EMISSIONS SUMMARY CARDS
        // ==================================

        function updateEmissionsSummary() {
            const selectedCountry = countrySelect.value;

            const countryEmissions = emissions
                .filter(record =>
                    record.Country === selectedCountry &&
                    Number(record.Year) >= 1970 &&
                    record.CO2_Emissions !== null &&
                    Number.isFinite(Number(record.CO2_Emissions))
                )
                .sort((a, b) => Number(a.Year) - Number(b.Year));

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

            document.getElementById("latestEmissions").textContent =
                `${formatNumber(latestEmission.CO2_Emissions)} tonnes`;

            const difference =
                Number(latestEmission.CO2_Emissions) -
                Number(firstEmission.CO2_Emissions);

            document.getElementById("emissionsChange").textContent =
                `${difference >= 0 ? "+" : ""}${formatNumber(difference)} tonnes`;
        }

        // ==================================
        // LINEAR REGRESSION
        // ==================================

        function linearTrend(observations) {
            if (observations.length < 2) {
                return null;
            }

            const meanYear = observations.reduce(
                (sum, item) => sum + item.year, 0
            ) / observations.length;

            const meanValue = observations.reduce(
                (sum, item) => sum + item.value, 0
            ) / observations.length;

            let covariance = 0;
            let variance = 0;

            observations.forEach(item => {
                const difference = item.year - meanYear;

                covariance += difference *
                    (item.value - meanValue);

                variance += difference * difference;
            });

            return variance === 0 ? null : covariance / variance;
        }

        // ==================================
        function updateCountryComparison() {
            const comparisonCountries = [
                "Australia",
                "India",
                "United Kingdom",
                "United States"
            ];

            const tableBody = document.getElementById("countryComparisonRows");
            tableBody.textContent = "";

            comparisonCountries.forEach(country => {
                const observations = validObservations(
                    emissions.filter(record => record.Country === country),
                    "Year",
                    "CO2_Emissions"
                );

                const row = document.createElement("tr");
                const first = observations[0];
                const latest = observations[observations.length - 1];
                const trend = linearTrend(observations);
                const change = first && latest
                    ? latest.value - first.value
                    : null;

                const values = observations.length === 0
                    ? [country, "No data", "-", "-", "-", "-"]
                    : [
                        country,
                        `${first.year}–${latest.year} (n = ${observations.length})`,
                        first.value.toFixed(2),
                        latest.value.toFixed(2),
                        `${change >= 0 ? "+" : ""}${change.toFixed(2)}`,
                        trend === null
                            ? "Insufficient data"
                            : `${trend >= 0 ? "+" : ""}${trend.toFixed(4)}`
                    ];

                values.forEach(value => {
                    const cell = document.createElement("td");
                    cell.textContent = value;
                    row.appendChild(cell);
                });

                tableBody.appendChild(row);
            });
        }
        // PEARSON CORRELATION
        // ==================================

        function pearsonCorrelation(pairs) {
            if (pairs.length < 2) {
                return null;
            }

            const meanX = pairs.reduce(
                (sum, pair) => sum + pair.temperature, 0
            ) / pairs.length;

            const meanY = pairs.reduce(
                (sum, pair) => sum + pair.emissions, 0
            ) / pairs.length;

            let cross = 0;
            let varianceX = 0;
            let varianceY = 0;

            pairs.forEach(pair => {
                const dx = pair.temperature - meanX;
                const dy = pair.emissions - meanY;

                cross += dx * dy;
                varianceX += dx * dx;
                varianceY += dy * dy;
            });

            if (varianceX === 0 || varianceY === 0) {
                return null;
            }

            return cross / Math.sqrt(varianceX * varianceY);
        }

        // ==================================
        // HISTORICAL CLIMATE ANALYSIS
        // ==================================

        function updateClimateAnalysis() {
            const temperatureObservations = validObservations(
                temperatures,
                "Year",
                "Temperature_Anomaly"
            );

            const temperatureSlope =
                linearTrend(temperatureObservations);

            const temperatureYears =
                temperatureObservations.length;

            document.getElementById("temperatureAnalysis").textContent =
                temperatureSlope === null
                    ? "Not enough temperature data to calculate a trend."
                    : `Across ${temperatureYears} annual observations (${temperatureObservations[0].year}–${temperatureObservations[temperatureYears - 1].year}), the fitted global temperature trend is ${temperatureSlope >= 0 ? "+" : ""}${temperatureSlope.toFixed(4)} °C per year.`;

            const selectedCountry = countrySelect.value;

            const emissionsObservations = validObservations(
                emissions.filter(
                    record => record.Country === selectedCountry
                ),
                "Year",
                "CO2_Emissions"
            );

            const emissionsSlope =
                linearTrend(emissionsObservations);

            const emissionsYears =
                emissionsObservations.length;

            document.getElementById("emissionsAnalysis").textContent =
                emissionsSlope === null
                    ? `Not enough emissions data for ${selectedCountry} to calculate a trend.`
                    : `Across ${emissionsYears} annual observations (${emissionsObservations[0].year}–${emissionsObservations[emissionsYears - 1].year}), the fitted CO₂ emissions per-person trend for ${selectedCountry} is ${emissionsSlope >= 0 ? "+" : ""}${emissionsSlope.toFixed(4)} tonnes per person per year.`;

            const emissionsByYear = new Map(
                emissionsObservations.map(
                    item => [item.year, item.value]
                )
            );

            const pairs = temperatureObservations
                .filter(item => emissionsByYear.has(item.year))
                .map(item => ({
                    year: item.year,
                    temperature: item.value,
                    emissions: emissionsByYear.get(item.year)
                }));

            const correlation = pearsonCorrelation(pairs);

            let comparisonMessage;

            if (correlation === null) {
                comparisonMessage =
                    `There are ${pairs.length} overlapping years, which is insufficient to calculate Pearson correlation.`;
            } else {
                comparisonMessage =
                    `For ${selectedCountry}, the Pearson correlation between global temperature anomalies and country-level CO₂ emissions per person is r = ${correlation.toFixed(3)} (n = ${pairs.length} matched years).`;
            }

            comparisonMessage +=
                " Correlation does not imply causation. The measures also represent different geographical scales.";

            document.getElementById("comparisonAnalysis").textContent =
                comparisonMessage;

            const findingParts = [];

            if (temperatureSlope !== null) {
                findingParts.push(
                    `Across ${temperatureYears} observations (${temperatureObservations[0].year}–${temperatureObservations[temperatureYears - 1].year}), global temperature has an overall fitted trend of ${temperatureSlope.toFixed(4)} °C per year (${(temperatureSlope * 10).toFixed(3)} °C per decade).`
                );
            }

            if (emissionsSlope !== null) {
                findingParts.push(
                    `For ${selectedCountry}, per-person emissions have an overall fitted trend of ${emissionsSlope.toFixed(4)} tonnes per person per year across ${emissionsYears} observations (${emissionsObservations[0].year}–${emissionsObservations[emissionsYears - 1].year}). This summarizes the full period; the chart shows year-to-year changes.`
                );
            }

            if (correlation === null) {
                findingParts.push(
                    `Only ${pairs.length} matched years are available, so a Pearson correlation could not be calculated.`
                );
            } else {
                const associationDirection = correlation > 0
                    ? "positive"
                    : correlation < 0
                        ? "negative"
                        : "near-zero";

                findingParts.push(
                    `The Pearson correlation is r = ${correlation.toFixed(3)} across ${pairs.length} matched years, indicating a ${associationDirection} linear association. This is descriptive, not causal: the comparison pairs global temperature with national emissions over time, and shared time trends may influence the correlation.`
                );
            }

            document.getElementById("findingsConclusion").textContent =
                findingParts.join(" ");
        }

        // ==================================
        // COUNTRY DROPDOWN EVENTS
        // ==================================

        countrySelect.addEventListener("change", () => {
            updateEmissionsChart();
            updateEmissionsSummary();
            updateClimateAnalysis();
        });

        // ==================================
        // INITIAL DASHBOARD LOAD
        // ==================================

        updateEmissionsChart();
        updateBubbleChart();
        updateCountryComparison();
        updateEmissionsSummary();
        updateClimateAnalysis();

        document.getElementById("data-status").textContent =
            "Climate data successfully loaded!";

    })

    .catch(error => {
        console.error("Dashboard error:", error);

        document.getElementById("data-status").textContent =
            "Unable to load climate data. Check the browser console.";
    });
