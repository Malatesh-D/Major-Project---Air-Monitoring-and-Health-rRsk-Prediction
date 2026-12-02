import React from "react";
import NextLink from "next/link";
import { Database, Building2, CloudSun, Radio, ExternalLink, CheckCircle2 } from "lucide-react";

export const metadata = {
  title: "Data Sources & Methodology — AirGuard AI",
  description: "Official government sources, meteorological APIs, and sensor networks supplying air quality data to AirGuard AI.",
};

const DATA_PROVIDERS = [
  {
    name: "Central Pollution Control Board (CPCB)",
    authority: "Ministry of Environment, Forest and Climate Change (MoEFCC), Govt. of India",
    url: "https://airquality.cpcb.gov.in/AQI_India/",
    description:
      "Statutory organization operating the National Air Quality Monitoring Programme (NAMP) and Continuous Ambient Air Quality Monitoring Stations (CAAQMS) across India.",
    coverage: "Nationwide reference monitors; 8 continuous reference stations across Bengaluru urban agglomeration.",
    metrics: ["PM2.5", "PM10", "NO2", "SO2", "CO", "Ozone (O3)", "NH3"],
    standard: "Indian National Air Quality Index (NAQI) piecewise linear breakpoint standard (2014/2015 methodology).",
  },
  {
    name: "Open Government Data (OGD) Platform India",
    authority: "National Informatics Centre (NIC) / Ministry of Electronics & IT",
    url: "https://www.data.gov.in/",
    description:
      "Public data portal providing automated programmatic feeds for daily and hourly environmental telemetry recorded at CPCB stations.",
    coverage: "Real-time published open datasets with periodic synchronization.",
    metrics: ["Hourly pollutant sub-indices", "Pollutant concentrations", "Station status"],
    standard: "Open Data License (Government of India).",
  },
  {
    name: "Karnataka State Pollution Control Board (KSPCB)",
    authority: "Government of Karnataka",
    url: "https://kspcb.karnataka.gov.in/",
    description:
      "State-level environmental regulatory body responsible for environmental compliance and local air quality monitoring stations in Bengaluru Metropolitan Area.",
    coverage: "Key urban nodes including BTM Layout, Peenya Industrial Area, Majestic (City Railway), Silk Board Junction, and Hebbal.",
    metrics: ["Local ambient concentrations", "Industrial zone air trends"],
    standard: "Air (Prevention and Control of Pollution) Act, 1981.",
  },
  {
    name: "India Meteorological Department (IMD)",
    authority: "Ministry of Earth Sciences, Govt. of India",
    url: "https://mausam.imd.gov.in/",
    description:
      "National meteorological agency providing synoptic observations and atmospheric parameters vital for air dispersion modeling.",
    coverage: "Bengaluru urban and rural meteorological observatories.",
    metrics: ["Ambient Temperature", "Relative Humidity", "Wind Speed & Direction", "Atmospheric Pressure", "Rainfall"],
    standard: "World Meteorological Organization (WMO) observational protocols.",
  },
];

export default function DataSourcesPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div>
        <div className="flex items-center space-x-2 text-emerald-400 text-xs font-mono uppercase tracking-wider mb-2">
          <Database className="w-4 h-4" />
          <span>Official Provenance & Verification</span>
        </div>
        <h1 className="text-3xl font-black text-white tracking-tight sm:text-4xl">Data Sources & Provenance</h1>
        <p className="text-sm text-slate-400 mt-2 max-w-3xl leading-relaxed">
          AirGuard AI aggregates ambient measurements directly from official Indian government monitoring programs
          and meteorological services. We never silently fabricate measurements or present synthetic estimates as real telemetry.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {DATA_PROVIDERS.map((provider) => (
          <div
            key={provider.name}
            className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 flex flex-col justify-between space-y-5 hover:border-slate-700 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-bold text-white">{provider.name}</h3>
                  <p className="text-[11px] text-emerald-400 font-medium mt-0.5">{provider.authority}</p>
                </div>
                <a
                  href={provider.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors"
                  title="Visit official portal"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">{provider.description}</p>

              <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
                <div>
                  <span className="text-slate-500 font-medium text-[11px] block">Coverage:</span>
                  <span className="text-slate-300 text-xs">{provider.coverage}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-medium text-[11px] block">Tracked Metrics:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {provider.metrics.map((m) => (
                      <span
                        key={m}
                        className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[10px] text-slate-300 font-mono"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 text-[11px] text-slate-400 flex items-center space-x-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{provider.standard}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Ingestion & Transparency Notice */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4">
        <h2 className="text-base font-bold text-white flex items-center space-x-2">
          <Radio className="w-4 h-4 text-emerald-400" />
          <span>Continuous Data Ingestion Protocol</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          The AirGuard ingestion engine queries published feeds at scheduled intervals. All ingested records preserve
          both the official source timestamp and our server ingestion timestamp separately to track data freshness.
          When live government API credentials are not provided in local environments, the system displays a clear
          development-mode status indicator so that simulated demonstration telemetry is never confused with official observations.
        </p>
      </div>
    </div>
  );
}

