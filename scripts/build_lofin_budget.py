"""Review_41 사업과 지방재정365 세부사업별 세출현황(CSV)을 맞춰 lofin_budget_2026.csv를 만든다.

매칭 기준: 같은 지자체 + 같은 세부사업명(공백·특수문자 무시).
같은 지자체에 같은 이름 사업이 여럿이면 회계구분이 같은 행을 우선하고, 그래도 여럿이면 모두 남긴다.
인천 서구는 2026년 서해구·검단구로 나뉘었으므로 Review_41의 인천 서구 사업은 서구·서해구·검단구 모두에서 찾는다.
광주·전남은 2026. 6. 30. 통합특별시 출범으로 지방재정365에서 '전남광주○○'로 표기되므로 그 이름도 함께 찾는다.

사용법:
    python3 scripts/build_lofin_budget.py <지방재정365_CSV_폴더> <Review_41.csv> <출력.csv>
"""
import csv, glob, io, re, sys, collections, json

IN_DIR, REVIEW, OUT = sys.argv[1], sys.argv[2], sys.argv[3]

SHORT = {'강원특별자치도': '강원', '경기도': '경기', '경상남도': '경남', '경상북도': '경북',
         '광주광역시': '광주', '대구광역시': '대구', '부산광역시': '부산', '서울특별시': '서울',
         '울산광역시': '울산', '인천광역시': '인천', '전라남도': '전남', '전북특별자치도': '전북',
         '충청남도': '충남'}
# Review_41 지자체 → 지방재정365에서 찾을 자치단체명 후보
ALIASES = {('인천', '서구'): ['인천서구', '인천서해구', '인천검단구']}

def norm(s):
    # 한글·영문·숫자만 남긴다(공백, 괄호, ·‧ㆍ?, 깨진 글자 등 무시)
    return re.sub(r'[^0-9A-Za-z가-힣]', '', s or '')

def base(s):
    # 괄호 안 부기(전환사업, 부서명, 세부 구분 등)를 뺀 사업명
    return norm(re.sub(r'\([^)]*\)', '', s or ''))

def read_csv(p):
    raw = open(p, 'rb').read()
    for enc in ('utf-8-sig', 'cp949'):
        try:
            return list(csv.DictReader(io.StringIO(raw.decode(enc))))
        except UnicodeDecodeError:
            pass
    raise SystemExit(f'인코딩 실패: {p}')

# 1) 지방재정365 행 모으기(파일 간 중복 제거)
lofin, seen = collections.defaultdict(list), set()
lofin_base, by_org_rows = collections.defaultdict(list), collections.defaultdict(list)
for p in sorted(glob.glob(f'{IN_DIR}/*.csv')):
    for r in read_csv(p):
        key = tuple(r.get(k, '') for k in ('자치단체코드', '회계구분명', '세부사업명', '예산현액', '지출액', '편성액', '분야코드', '부문코드'))
        if key in seen:
            continue
        seen.add(key)
        lofin[(r['자치단체명'], norm(r['세부사업명']))].append(r)
        lofin_base[(r['자치단체명'], base(r['세부사업명']))].append(r)
        by_org_rows[r['자치단체명']].append(r)
orgs = {k[0] for k in lofin}

import difflib
def find(cands, rv):
    """정확 → 괄호 제외 → 유사(같은 회계, 0.9 이상) 순으로 찾는다."""
    n, b = norm(rv['ProjectName']), base(rv['ProjectName'])
    hits = [r for c in cands for r in lofin.get((c, n), [])]
    if hits:
        return hits, 'exact'
    if b:
        hits = [r for c in cands for r in lofin_base.get((c, b), [])]
        pre = [r for r in hits if norm(r['세부사업명']).startswith(n)]
        if pre:
            return pre, 'prefix'
        if hits:
            return hits, 'base'
    best, score = [], 0.0
    for c in cands:
        for r in by_org_rows.get(c, []):
            if r['회계구분명'] != rv['AccountType']:
                continue
            s = difflib.SequenceMatcher(None, n, norm(r['세부사업명'])).ratio()
            if s > score + 1e-9:
                best, score = [r], s
            elif abs(s - score) < 1e-9:
                best.append(r)
    if score >= 0.9:
        return best, 'fuzzy'
    return [], None

# 2) Review_41과 맞추기
review = read_csv(REVIEW)
out, stat = [], collections.Counter()
by_org = collections.Counter()
for rv in review:
    sp = SHORT.get(rv['Province'], rv['Province'])
    cands = ALIASES.get((sp, rv['District']), [sp + rv['District']])
    if sp in ('광주', '전남'):  # 2026. 6. 30. 전남광주통합특별시 출범으로 지방재정365 이름이 바뀜
        cands = cands + ['전남광주' + rv['District']]
    if not any(c in orgs for c in cands):
        stat['자료없음'] += 1
        by_org[(sp + rv['District'], '자료없음')] += 1
        continue
    hits, mtype = find(cands, rv)
    if not hits:
        stat['미매칭'] += 1
        by_org[(sp + rv['District'], '미매칭')] += 1
        continue
    same_acct = [r for r in hits if r['회계구분명'] == rv['AccountType']]
    if same_acct:
        hits = same_acct
    stat['매칭'] += 1
    stat['방식:' + mtype] += 1
    stat['매칭(복수)' if len(hits) > 1 else '매칭(단일)'] += 1
    by_org[(sp + rv['District'], '매칭')] += 1
    for r in hits:
        out.append({'review_id': rv['id'], 'org_name': r['자치단체명'], 'account': r['회계구분명'],
                    'project_name': r['세부사업명'], 'base_date': r['집행일자'],
                    'budget': r['예산현액'], 'national': r['국비'], 'province_fund': r['시도비'],
                    'local_fund': r['시군구비'], 'etc_fund': r['기타'], 'spent': r['지출액'],
                    'compiled': r['편성액'], 'field': r['분야명'], 'sector': r['부문명'],
                    'match_count': len(hits), 'match_type': mtype})

with open(OUT, 'w', encoding='utf-8', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(out[0].keys()) if out else ['review_id'])
    w.writeheader(); w.writerows(out)

print(json.dumps({'review_rows': len(review), 'stat': stat, 'out_rows': len(out)}, ensure_ascii=False))
orgnames = sorted({o for o, _ in by_org})
for o in orgnames:
    m, u, n = by_org[(o, '매칭')], by_org[(o, '미매칭')], by_org[(o, '자료없음')]
    print(f'{o}\t매칭 {m}\t미매칭 {u}\t자료없음 {n}')
