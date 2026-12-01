-- 재난안전예산 사업 검색 앱이 쓰는 Supabase 구조(참고용)
-- 실제 데이터는 Supabase에 있고, 이 저장소에는 들어 있지 않다.

-- 1) 재난안전사업 분류 자료
--    출처: 국립재난안전연구원, 2026년 지방자치단체 재난안전예산 사전검토 사업분류 결과(2026. 6. 30.)
--    41개 지자체, 7,101건(사업 제외 543건은 미수록)
create table if not exists public."Review_41" (
  id bigint primary key,
  "Province" text,          -- 시도
  "District" text,          -- 구·군(광역 본청은 '본청')
  "Bureau" text,            -- 실
  "Department" text,        -- 과
  "AccountType" text,       -- 회계구분
  "ProjectName" text,       -- 사업명
  "Sector" text,            -- 분야
  "Type" text,              -- 유형
  "LegalCategory" text,     -- 법정분류
  "ManagementStage" text    -- 재난관리단계(예방·대비·대응·복구)
);

-- 2) 지방재정365 세부사업별 세출현황(2026. 11. 29. 기준)을 Review_41 사업과 연결한 표
--    scripts/build_lofin_budget.py로 만든 CSV를 넣는다(8,569행).
create table if not exists public.lofin_budget_2026 (
  id bigint primary key,
  review_id bigint not null references public."Review_41"(id),
  org_name text,            -- 지방재정365 자치단체명
  account text,             -- 회계구분
  project_name text,        -- 지방재정365 세부사업명
  base_date text,           -- 기준일(YYYYMMDD)
  budget bigint,            -- 예산현액
  national bigint,          -- 국비
  province_fund bigint,     -- 시도비
  local_fund bigint,        -- 시군구비
  etc_fund bigint,          -- 기타
  spent bigint,             -- 지출액
  compiled bigint,          -- 편성액
  field text,               -- 분야명
  sector text,              -- 부문명
  match_count int,          -- 한 사업에 연결된 행 수
  match_type text           -- exact / prefix / base / fuzzy
);
create index if not exists lofin_budget_2026_review_id_idx on public.lofin_budget_2026 (review_id);

-- 3) 행 수준 보안(RLS): 누구나 조회만 할 수 있고 수정·삭제는 막는다
alter table public."Review_41" enable row level security;
create policy "누구나 조회만 가능" on public."Review_41"
  for select to anon, authenticated using (true);

alter table public.lofin_budget_2026 enable row level security;
create policy "누구나 조회만 가능" on public.lofin_budget_2026
  for select to anon, authenticated using (true);

-- 4) 검색 함수 search_projects(keyword)
--    사업명에 검색어가 들어간 사업은 match_type 'exact', 이름이 비슷한 사업은 'similar'로 돌려준다.
--    (pg_trgm 유사도 사용) 함수 정의는 Supabase의 Database → Functions에 있다.
