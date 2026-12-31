"""Opt-in, read-only collectors for explicitly scoped resources.

Run with python -m controlgraph.collectors --help. No cloud writes; no discovery
of unrelated accounts/repositories. An incomplete read yields missing evidence.
"""
import argparse, os, re, json, time
from urllib.parse import quote
import httpx
from .settings import Settings
from .store import Store

def github_snapshot(repo, token="", client=None):
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+",repo) or any(p in (".","..") for p in repo.split("/")):
        raise ValueError("Use an explicit owner/repository")
    headers={"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"ControlGraph/1.0"}
    if token: headers["Authorization"]="Bearer "+token
    if client is None:
        with httpx.Client(timeout=15,follow_redirects=False) as managed:
            return github_snapshot(repo,token,managed)
    base="https://api.github.com/repos/"+"/".join(quote(p,safe="") for p in repo.split("/"))
    attrs={}
    errors=[]
    try:
        response=client.get(base,headers=headers)
        if response.status_code!=200: return attrs,["Repository metadata unavailable (HTTP "+str(response.status_code)+")"]
        info=response.json()
        security=info.get("security_and_analysis") or {}
        scan=security.get("secret_scanning") or {}
        if scan.get("status") in ("enabled","disabled"): attrs["secret_scanning"]=scan["status"]=="enabled"
        else: errors.append("Secret scanning setting unavailable")
        branch=info.get("default_branch")
        if isinstance(branch,str) and branch:
            branch_response=client.get(base+"/branches/"+quote(branch,safe=""),headers=headers)
            if branch_response.status_code==200:
                protected=branch_response.json().get("protected")
                if type(protected) is bool: attrs["branch_protection"]=protected
                else: errors.append("Protected field unavailable")
            else: errors.append("Branch read unsuccessful (HTTP "+str(branch_response.status_code)+")")
        else: errors.append("Default branch unavailable")
    except (httpx.HTTPError,ValueError,TypeError,AttributeError):
        errors.append("GitHub response could not be collected/parsed")
    return attrs,errors

def aws_bucket_snapshot(client,bucket,account):
    attrs={};errors=[]
    try:
        policy=client.get_bucket_policy_status(Bucket=bucket,ExpectedBucketOwner=account).get("PolicyStatus",{}).get("IsPublic")
        if type(policy) is bool: attrs["policy_public"]=policy
        else: errors.append("Policy public status unavailable")
    except Exception: errors.append("Bucket policy status unavailable")
    try:
        block=client.get_public_access_block(Bucket=bucket,ExpectedBucketOwner=account)["PublicAccessBlockConfiguration"]
        fields=["BlockPublicAcls","IgnorePublicAcls","BlockPublicPolicy","RestrictPublicBuckets"]
        if all(type(block.get(f)) is bool for f in fields): attrs["public_access_block_all"]=all(block[f] for f in fields)
        else: errors.append("Incomplete public access block configuration")
    except Exception as e:
        code=getattr(e,"response",{}).get("Error",{}).get("Code")
        if code=="NoSuchPublicAccessBlockConfiguration": attrs["public_access_block_all"]=False
        else: errors.append("Bucket-level public access block unavailable")
    return attrs,errors

def aws_iam_snapshot(client,user):
    try:
        pages=client.get_paginator("list_mfa_devices").paginate(UserName=user)
        enrolled=any(bool(page.get("MFADevices")) for page in pages)
        return {"mfa_device_enrolled":enrolled},[]
    except Exception:
        return {},["IAM MFA enrollment could not be collected"]

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--interval",type=int,default=0,help="Repeat collection every N seconds (minimum 60); 0 runs once")
    sub=parser.add_subparsers(dest="provider",required=True)
    gh=sub.add_parser("github");gh.add_argument("repositories",nargs="+",help="Explicit production owner/repository names")
    aws=sub.add_parser("aws");aws.add_argument("--bucket",action="append",default=[]);aws.add_argument("--iam-user",action="append",default=[]);aws.add_argument("--profile")
    args=parser.parse_args()
    if args.interval!=0 and args.interval<60: parser.error("--interval must be 0 or at least 60 seconds")
    store=Store(Settings.from_env().database);store.init()
    while True:
        run_once(args,store,parser)
        if not args.interval: break
        time.sleep(args.interval)

def run_once(args,store,parser):
    results=[]
    def save(namespace,kind,rid,attrs,errors):
        # Empty attributes deliberately produce UNKNOWN rather than silently skipping failed reads.
        row=store.ingest(namespace,kind,rid,attrs,namespace+"-collector",None,"local-collector")
        results.append({"resource_id":rid,**row,"collection_warnings":errors})
    if args.provider=="github":
        for repo in args.repositories:
            attrs,errors=github_snapshot(repo,os.getenv("GITHUB_TOKEN",""))
            save("github","production_repository",repo.lower(),attrs,errors)
    else:
        if not args.bucket and not args.iam_user: parser.error("Specify at least one --bucket or --iam-user")
        try: import boto3
        except ImportError: parser.error("Install optional AWS SDK: python -m pip install -r requirements-aws.txt")
        session=boto3.Session(profile_name=args.profile)
        # STS supplies account namespace; bucket reads enforce expected owner.
        account=session.client("sts").get_caller_identity()["Account"]
        s3=session.client("s3");iam=session.client("iam")
        for bucket in args.bucket:
            attrs,errors=aws_bucket_snapshot(s3,bucket,account)
            save("aws-"+account,"aws_s3_bucket",bucket,attrs,errors)
        for user in args.iam_user:
            attrs,errors=aws_iam_snapshot(iam,user)
            save("aws-"+account,"aws_iam_user",user,attrs,errors)
    print(json.dumps(results,indent=2))

if __name__=="__main__": main()
