"""Export the cleaned Velocity workbook to static JSON for the web prototype.
Usage: python3 -I export_json.py <workbook.xlsx> <out_dir>
Writes fleet.json (real data only). Sample data lives in src/data/sample.ts.
"""
import sys, json, datetime as dt, openpyxl

src, out = sys.argv[1], sys.argv[2]
wb = openpyxl.load_workbook(src)

def d(v):
    return v.date().isoformat() if isinstance(v, dt.datetime) else (v.isoformat() if isinstance(v, dt.date) else None)

def s(v):
    if v is None: return None
    if isinstance(v, str):
        v = v.strip()
        if v.startswith('='): return None
        return v or None
    return v

assets = []
ws = wb['Asset Register']
hdr = [c.value for c in ws[4]]
for r in ws.iter_rows(min_row=5, values_only=True):
    if not r[0]: continue
    row = dict(zip(hdr, r))
    assets.append({
        'id': row['Asset ID'], 'rego': row['Registration'], 'type': row['Asset Type'],
        'make': s(row['Make']), 'model': s(row['Model']), 'year': s(row['Year']),
        'vin': s(row['VIN / Chassis']), 'unit': s(row['Fleet / Unit No.']),
        'depot': s(row['Assigned Depot']), 'inService': d(row['In Service Date']),
        'odometer': s(row['Odometer (km)']), 'engineHours': s(row['Engine Hours']),
        'intervalKm': s(row['Service Interval (km)']), 'intervalMonths': s(row['Service Interval (months)']),
        'tyreSize': s(row['Tyre Size']), 'notes': s(row['Notes']),
    })

services = []
ws = wb['Services']
hdr = [c.value for c in ws[4]]
for i, r in enumerate(ws.iter_rows(min_row=5, values_only=True)):
    if not r[1]: continue
    row = dict(zip(hdr, r))
    cost = [row['Labour Cost'], row['Parts Cost'], row['Other Cost']]
    cost = [c for c in cost if isinstance(c, (int, float))]
    services.append({
        'id': f'SVC-{i+1:04d}', 'date': d(row['Date']), 'assetId': row['Asset ID'],
        'odometer': s(row['Odometer (km)']), 'jobType': row['Job Type'],
        'description': s(row['Work Description']), 'workshop': s(row['Workshop / Mechanic']),
        'labour': s(row['Labour Cost']), 'parts': s(row['Parts Cost']), 'other': s(row['Other Cost']),
        'total': sum(cost) if cost else None, 'ref': s(row['Job Card / Invoice Ref']), 'notes': s(row['Notes']),
    })

tyres = []
ws = wb['Tyres']
hdr = [c.value for c in ws[4]]
for i, r in enumerate(ws.iter_rows(min_row=5, values_only=True)):
    if not r[1]: continue
    row = dict(zip(hdr, r))
    tyres.append({
        'id': f'TYR-{i+1:04d}', 'date': d(row['Date']), 'assetId': row['Asset ID'],
        'position': s(row['Position']), 'action': s(row['Action']), 'cost': s(row['Cost']),
        'reason': s(row['Reason for Removal / Fitment']), 'notes': s(row['Notes']),
    })

def table(name, cols_map, prefix):
    ws = wb[name]; hdr = [c.value for c in ws[4]]; outl = []
    for i, r in enumerate(ws.iter_rows(min_row=5, values_only=True)):
        row = dict(zip(hdr, r))
        if not row.get('Asset ID') and not row.get(list(cols_map.values())[0]): continue
        outl.append({k: (d(row[v]) or s(row[v])) for k, v in cols_map.items()} | {'id': f'{prefix}-{i+1:04d}'})
    return outl

ws = wb['Settings']
settings = {}
for r in ws.iter_rows(min_row=5, max_row=8, values_only=True):
    if r[0]: settings[r[0]] = r[1]

data = {
    'source': src.split('/')[-1], 'exportedAt': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
    'settings': {'defaultIntervalMonths': settings.get('Default service interval (months)', 3)},
    'assets': assets, 'services': services, 'tyres': tyres,
    'defects': table('Defects', {'reported': 'Reported Date', 'assetId': 'Asset ID', 'description': 'Defect / Breakdown Description'}, 'DEF'),
    'invoices': table('Expenses', {'invoiceDate': 'Invoice Date', 'assetId': 'Asset ID', 'supplier': 'Supplier'}, 'INV'),
}
with open(f'{out}/fleet.json', 'w') as f:
    json.dump(data, f, indent=1)
print(len(assets), 'assets', len(services), 'services', len(tyres), 'tyres', len(data['defects']), 'defects', len(data['invoices']), 'invoices')
