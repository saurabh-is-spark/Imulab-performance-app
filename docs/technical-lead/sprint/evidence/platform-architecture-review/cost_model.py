"""Illustrative architecture budgets, not provisioning code or a billing forecast.

Run from any directory. Public rates were read on 2026-10-01; allowances are
explicit estimates. No network, credentials, application imports or cloud writes.
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HOURS = 730
SCENARIOS = [
    dict(name="S1", mau=1000, api_m=0.5, human_m=0.4, peak_human_rps=20,
         db_gb=20, files_gb=100, egress_gb=100, logs_gb=10,
         sb_compute_hour=0.0822, rds_hour=0.401, cpu=1.5, memory=3, lcu=1,
         a_host=(90,180), a_stage=(50,120), a_recovery=(20,60), a_ops=(40,120),
         b_network=(100,180), b_stage=(90,150), b_recovery=(20,60), b_ops=(40,120)),
    dict(name="S2", mau=10000, api_m=5, human_m=3, peak_human_rps=100,
         db_gb=100, files_gb=500, egress_gb=1000, logs_gb=50,
         sb_compute_hour=0.2877, rds_hour=0.801, cpu=3, memory=6, lcu=2,
         a_host=(180,400), a_stage=(50,120), a_recovery=(30,120), a_ops=(100,250),
         b_network=(120,250), b_stage=(90,150), b_recovery=(30,120), b_ops=(100,250)),
    dict(name="S3", mau=100000, api_m=50, human_m=20, peak_human_rps=500,
         db_gb=1000, files_gb=5000, egress_gb=10000, logs_gb=200,
         sb_compute_hour=0.562, rds_hour=1.602, cpu=12, memory=24, lcu=10,
         a_host=(500,1500), a_stage=(100,250), a_recovery=(200,600), a_ops=(300,1000),
         b_network=(200,500), b_stage=(100,250), b_recovery=(200,600), b_ops=(300,1000)),
]
rows=[]
def add(s,p,line,lo,hi=None,basis="public_rate"):
    rows.append(dict(scenario=s['name'],platform=p,line=line,
                     low_usd=round(lo,2),high_usd=round(lo if hi is None else hi,2),basis=basis))

for s in SCENARIOS:
    add(s,'A','Supabase Team organization',599)
    add(s,'A','Primary compute minus organization credit',s['sb_compute_hour']*HOURS-10)
    add(s,'A','Database above 8 GB',max(0,s['db_gb']-8)*0.125)
    add(s,'A','28 day PITR',0.55*HOURS)
    add(s,'A','Primary files above 100 GB',max(0,s['files_gb']-100)*0.0213)
    add(s,'A','Uncached Supabase egress above 250 GB',max(0,s['egress_gb']-250)*0.09)
    add(s,'A','One primary log drain fixed fee',0.0822*HOURS)
    for key,label in [('a_host','Node API and worker host including onward transfer'),
                      ('a_stage','Isolated synthetic staging'),
                      ('a_recovery','Independent DB/object backup copies and recovery storage'),
                      ('a_ops','Log ingest/drain events/archive, email, secrets and alerts')]:
        add(s,'A',label,*s[key],basis='planning_allowance_not_quote')
    add(s,'B','RDS PostgreSQL Multi-AZ compute',s['rds_hour']*HOURS)
    add(s,'B','RDS Multi-AZ gp3 provisioned database storage',s['db_gb']*0.274)
    add(s,'B','Cognito Essentials direct/social MAUs',max(0,s['mau']-10000)*0.015)
    add(s,'B','Fargate Linux x86 CPU and memory',HOURS*(s['cpu']*0.04656+s['memory']*0.00511))
    add(s,'B','One ALB plus assumed consumed LCUs',HOURS*(0.027+s['lcu']*0.008))
    add(s,'B','Primary S3 Standard files',s['files_gb']*0.0245)
    add(s,'B','Internet transfer budget at 0.09 per GB above 100 GB',max(0,s['egress_gb']-100)*0.09,basis='planning_allowance_region_and_path_need_quote')
    for key,label in [('b_network','Two-AZ outbound networking, endpoints, IPs and transfer'),
                      ('b_stage','Isolated synthetic staging'),
                      ('b_recovery','Additional DB/object backup copies and recovery storage'),
                      ('b_ops','S3 requests, KMS, secrets, logs, audit events, email and alerts')]:
        add(s,'B',label,*s[key],basis='planning_allowance_not_quote')
    # Business Support+ for production. Staging uses Basic in this scenario.
    # Apply 9% to all modeled non-support spend as a conservative small-estate allowance.
    b=[x for x in rows if x['scenario']==s['name'] and x['platform']=='B']
    add(s,'B','Business Support+ budget',max(29,sum(x['low_usd'] for x in b)*0.09),
        max(29,sum(x['high_usd'] for x in b)*0.09),basis='public_percentage_budget_not_account_invoice')

totals=[]
for s in SCENARIOS:
    for p in ['A','B']:
        selected=[x for x in rows if x['scenario']==s['name'] and x['platform']==p]
        lo=round(sum(x['low_usd'] for x in selected),2)
        hi=round(sum(x['high_usd'] for x in selected),2)
        totals.append(dict(scenario=s['name'],platform=p,monthly_low_usd=lo,monthly_high_usd=hi,
                           sixty_month_low_usd=round(lo*60,2),sixty_month_high_usd=round(hi*60,2)))
with (ROOT/'cost-lines.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=rows[0].keys(),lineterminator='\n');w.writeheader();w.writerows(rows)
(ROOT/'cost-model.json').write_text(json.dumps(dict(
    kind='illustrative_constant_workload_budget_not_forecast',currency='USD',tax_included=False,
    hours_per_month=HOURS,region='Frankfurt',scenarios=SCENARIOS,totals=totals,
    exclusions=['Supabase HA/private connectivity/Enterprise uplift not quoted',
                'Cognito extra UserRead throughput for S3 not quoted',
                'Warm cross-region failover and Cognito MRR not included on either side',
                'Labor, coding agents, support retainer, audits, lab, Garmin, payments, clinical/content rights, mobile signing',
                'Reserved-use discounts, tax, FX, inflation, volume growth, excess IOPS and large raw sensor/video workloads'],
    non_equivalence='A has PITR and independent copies but no evidenced automatic primary failover; B includes two-AZ DB failover.'
),indent=2)+'\n')
print(json.dumps(totals,indent=2))
