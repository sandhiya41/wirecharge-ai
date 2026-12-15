// WireCharge AI - Optional C# ASP.NET Core 8 Infrastructure Health & Grid Load Service
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using System.Collections.Concurrent;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

var corridorLoad = new ConcurrentDictionary<string, object>();
corridorLoad["DYN-SF-101"] = new { Corridor = "Bayshore Express Lane", GridLoadKw = 412.5, ActiveCoils = 12, IsSimulated = true };
corridorLoad["DYN-PA-280"] = new { Corridor = "Silicon Valley I-280", GridLoadKw = 528.0, ActiveCoils = 17, IsSimulated = true };

app.MapGet("/health", () => Results.Ok(new { status = "healthy", service = "wirecharge-csharp-infra-service" }));
app.MapGet("/api/infra/grid-load", () => Results.Ok(new { timestamp = DateTime.UtcNow, corridors = corridorLoad.Values }));

app.Run();
