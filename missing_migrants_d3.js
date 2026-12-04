let regions = [];
let currentRegion = "North America";

const bw = 1000,
  bh = 600;
const bm = { top: 30, right: 20, bottom: 50, left: 350 };

let allData = [];

d3.csv("Missing_Migrants_Global_Figures_allData.csv").then((data) => {
  allData = data;

  regions = [...new Set(data.map((d) => d["Region of Incident"]))];

  populateRegionDropdown();
  draw(data);
});

function get_region_data(data) {
  return data.filter((d) => d["Region of Incident"] === currentRegion);
}

function draw(data) {
  const region_data = get_region_data(data);

  const year_data = d3
    .rollups(
      region_data,
      (v) => ({
        total: d3.sum(v, (d) => +d["Total Number of Dead and Missing"] || 0),

        men: d3.sum(v, (d) => +d["Number of Males"] || 0),

        women: d3.sum(v, (d) => +d["Number of Females"] || 0),

        children: d3.sum(v, (d) => +d["Number of Children"] || 0),
      }),
      (d) => d["Incident Year"] || "Unknown",
    )
    .map(([name, values]) => ({
      name,
      ...values,
    }));

  const valid_year_data = year_data.filter(
    (d) => d.name !== "Unknown" && Number.isFinite(+d.name),
  );

  const cause_data = d3
    .rollups(
      region_data,
      (v) => d3.sum(v, (d) => +d["Number of Dead"] || 0),
      (d) => d["Cause of Death"] || "Unknown",
    )
    .map(([name, value]) => ({
      name,
      value,
    }));

  const route_data = d3
    .rollups(
      region_data,
      (v) => d3.sum(v, (d) => +d["Total Number of Dead and Missing"] || 0),
      (d) => d["Migration Route"] || "Unknown",
    )
    .map(([name, value]) => ({
      name,
      value,
    }));

  const chartContainer = d3.select("#container");

  chartContainer.selectAll("*").remove();

  const tooltip = d3
    .select("body")
    .append("div")
    .attr("class", "year-tooltip")
    .style("opacity", 0);

  cause_data.sort((a, b) => b.value - a.value);
  route_data.sort((a, b) => b.value - a.value);

  const cause_height = Math.max(
    bh,
    cause_data.length * 30 + bm.top + bm.bottom,
  );
  const route_height = Math.max(
    bh,
    route_data.length * 30 + bm.top + bm.bottom,
  );
  const year_height = Math.max(bh, year_data.length * 30 + bm.top + bm.bottom);

  chartContainer.append("h3").text(`Dead/Missing by Year (${currentRegion})`);

  const line_svg = chartContainer
    .append("svg")
    .attr("width", "90%")
    .attr("viewBox", `0 0 ${bw} ${year_height}`);

  const linex = d3
    .scaleLinear()
    .domain(d3.extent(year_data, (d) => +d.name))
    .range([bm.left, bw - bm.right]);

  const liney = d3
    .scaleLinear()
    .domain([0, d3.max(year_data, (d) => d.total) || 1])
    .nice()
    .range([bh - bm.bottom, bm.top]);

  line_svg
    .append("g")
    .attr("transform", `translate(0,${bh - bm.bottom})`)
    .call(d3.axisBottom(linex).tickFormat(d3.format("d")));

  line_svg
    .append("g")
    .attr("transform", `translate(${bm.left},0)`)
    .call(d3.axisLeft(liney));

  chartContainer.append("h3").text(`Dead/Missing by Cause (${currentRegion})`);

  const svg = chartContainer
    .append("svg")
    .attr("width", "90%")
    .attr("viewBox", `0 0 ${bw} ${cause_height}`);

  const x = d3
    .scaleLinear()
    .domain([0, d3.max(cause_data, (d) => d.value) || 1])
    .nice()
    .range([bm.left, bw - bm.right]);

  const y = d3
    .scaleBand()
    .domain(cause_data.map((d) => d.name))
    .range([bm.top, cause_height - bm.bottom])
    .padding(0.2);

  svg
    .append("g")
    .attr("transform", `translate(0,${cause_height - bm.bottom})`)
    .call(d3.axisBottom(x));

  svg
    .append("g")
    .attr("transform", `translate(${bm.left},0)`)
    .call(d3.axisLeft(y));

  chartContainer.append("h3").text(`Dead/Missing by Route (${currentRegion})`);

  const svg2 = chartContainer
    .append("svg")
    .attr("width", "90%")
    .attr("viewBox", `0 0 ${bw} ${route_height}`);

  const x2 = d3
    .scaleLinear()
    .domain([0, d3.max(route_data, (d) => d.value)])
    .nice()
    .range([bm.left, bw - bm.right]);

  const y2 = d3
    .scaleBand()
    .domain(route_data.map((d) => d.name))
    .range([bm.top, route_height - bm.bottom])
    .padding(0.2);

  svg2
    .append("g")
    .attr("transform", `translate(0,${route_height - bm.bottom})`)
    .call(d3.axisBottom(x2));

  svg2
    .append("g")
    .attr("transform", `translate(${bm.left},0)`)
    .call(d3.axisLeft(y2));

  function render() {
    const line = d3
      .line()
      .x((d) => linex(+d.name))
      .y((d) => liney(d.total));

    line_svg
      .append("path")
      .datum(valid_year_data)
      .attr("class", "line")
      .attr("fill", "none")
      .attr("stroke", "#f59e0b")
      .attr("stroke-width", 2)
      .attr("d", line);

    line_svg
      .selectAll(".dot")
      .data(valid_year_data)
      .join("circle")
      .attr("class", "dot")
      .attr("cx", (d) => linex(+d.name))
      .attr("cy", (d) => liney(d.total))
      .attr("r", 5)
      .attr("fill", "#fbbf24")

      .on("mouseover", function (event, d) {
        d3.select(this).attr("r", 8);

        tooltip.style("opacity", 1).html(`
            <strong>Known Deaths</strong>
            <hr>
            <p>Men: ${d3.format(",")(d.men)}</p>
            <p>Women: ${d3.format(",")(d.women)}</p>
            <p>Children: ${d3.format(",")(d.children)}</p>
            <hr>
        `);
      })

      .on("mousemove", function (event) {
        tooltip
          .style("left", `${event.clientX + 15}px`)
          .style("top", `${event.clientY + 15}px`);
      })

      .on("mouseout", function () {
        d3.select(this).attr("r", 5);

        tooltip.style("opacity", 0);
      });
    svg
      .selectAll(".bar")
      .data(cause_data)
      .join("rect")
      .attr("class", "bar")
      .attr("x", bm.left)
      .attr("y", (d) => y(d.name))
      .attr("width", (d) => x(d.value) - bm.left)
      .attr("height", y.bandwidth())
      .attr("fill", "#2563eb");

    svg2
      .selectAll(".bar")
      .data(route_data)
      .join("rect")
      .attr("class", "bar")
      .attr("x", bm.left)
      .attr("y", (d) => y2(d.name))
      .attr("width", (d) => x2(d.value) - bm.left)
      .attr("height", y2.bandwidth())
      .attr("fill", "#16a34a");
  }

  render();
}

function renderAllCharts() {
  draw(allData);
}

function populateRegionDropdown() {
  const regionSelect = document.getElementById("region-select");

  regionSelect.innerHTML = "";

  regions.forEach((region) => {
    const option = document.createElement("option");
    option.value = region;
    option.textContent = region;
    regionSelect.appendChild(option);
  });

  regionSelect.value = currentRegion;
}

document
  .getElementById("region-select")
  .addEventListener("change", function () {
    currentRegion = this.value;
    renderAllCharts();
  });
