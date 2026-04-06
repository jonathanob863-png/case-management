# Location Monitor — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** Analysts managing geographic monitoring tasks
**Tool Key:** location_monitor
**SOP Type:** sop
**Estimated Minutes:** 40
---
## 1. Purpose
The Location Monitor module enables geographic monitoring of subjects and assets, including proximity alerts, geofencing, location history tracking, and map-based visualisation.
---
## 2. Scope
Applies to all location-based monitoring tasks, including travel security, asset tracking, and subject movement analysis.
---
## 3. Roles and Responsibilities
| Role | Responsibility |
|------|---------------|
| Analyst | Create and configure location monitors. Review alerts. Update location data. |
| Senior Analyst | Approve geofence configurations. Review escalated alerts. |
| Manager | Oversee all active monitors. Manage alert thresholds. |
---
## 4. Creating a Location Monitor
1. Navigate to **Location Monitor** from the sidebar.
2. Click **+ New Monitor**.
3. Complete the configuration:
   - **Subject/Asset Name** — the entity being monitored.
   - **Monitor Type** — Travel Security, Asset Tracking, or Subject Movement.
   - **Geofence Zones** — define geographic boundaries on the map.
   - **Alert Radius** — proximity alert distance in kilometres.
   - **Check Frequency** — how often the system checks for updates.
4. Click **Activate** to start monitoring.
---
## 5. Alert Configuration
| Alert Type | Trigger |
|-----------|---------|
| Proximity Alert | Subject enters defined radius of a point of interest |
| Geofence Breach | Subject exits or enters a defined geographic boundary |
| Movement Alert | Subject moves beyond expected travel pattern |
| Inactivity Alert | No location update received within expected timeframe |
---
## 6. Map Visualisation
- The map view shows all active monitors with real-time positions.
- Click a marker to view subject details and recent movement history.
- Use the drawing tools to create custom geofence zones.
- Heat maps show historical movement density.
---
## 7. Troubleshooting
| Issue | Resolution |
|-------|-----------|
| Alerts not triggering | Check geofence zone configuration and alert thresholds |
| Map not loading | Verify internet connection and browser permissions |
| Stale location data | Check the data source integration and refresh frequency |
---
## 8. Related SOPs
- Subject Monitoring SOP
- Case Management SOP
