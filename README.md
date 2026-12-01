# Safety Budget Explorer

Supabase와 연동된 재난안전예산 사업 검색 웹앱을 만들어줘.

[Supabase 연결 정보]

- Project URL: https://rdorpgfabezfhxcipmqp.supabase.co

- Publishable Key: sb_publishable_kKGvFnk8XybRELWBA7FHsw_QHvnYIM8

- 테이블명: review_41

- 컬럼: "Province", "District", "Bureau", "Department", "AccountType", "ProjectName", "Sector", "Type", "LegalCategory", "ManagementStage"

  (컬럼명은 대문자가 섞여 있으니 SQL 쿼리 작성 시 반드시 큰따옴표로 감싸서 사용해줘. 예: select "ProjectName" from review_41)

[기능]

1. 검색창에 키워드를 입력하면 "ProjectName" 컬럼에서 해당 키워드가 포함된 사업을 검색해서 카드 리스트로 보여줘

2. 정확히 일치하는 사업이 없어도 유사한 사업명이 있으면 함께 보여줘 (부분 일치 우선순위 높게)

3. 각 결과 카드에는 사업명, 시도("Province"), 구/군("District"), 부서("Bureau", "Department"), 분야("Sector"), 유형("Type"), 관리단계("ManagementStage")를 표시해줘

4. 관리단계(예방/대비/대응/복구)는 색상 태그로 구분해서 보여줘

5. 카드를 클릭하면 전체 정보를 상세하게 보여주는 모달을 띄워줘

6. 검색 결과가 없을 땐 "일치하는 사업이 없습니다" 메시지를 보여줘

[디자인]

- 깔끔하고 가독성 높은 데이터 조회 도구 느낌

- Primary 컬러는 #1428A0 (Samsung Blue 톤)

- 카드형 리스트, 라운드 모서리 8~12px, 은은한 그림자

- 한글 가독성 좋은 사스리프 폰트

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://safety-finder-hub.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/23525e4a-444b-4ec6-969d-d6b84df5fc2f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
