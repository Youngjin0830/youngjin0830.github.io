# 황영진 홈페이지

- 소개, 연구, 발표, 이력: `content.js`
- 논문: `python3 tools/bib2js.py <references.bib 경로>`를 실행하면 `data/publications.js`가 갱신됩니다.
- 영어(기본) `index.html`, 한국어 `ko/index.html`. 빌드 과정이 없는 정적 사이트입니다.
- 배포: GitHub 저장소의 Settings → Pages → Deploy from a branch → `main` / `/ (root)`
- 파일을 고친 뒤 올리기 전에 `python3 tools/version.py`를 실행합니다. 방문자의 브라우저가 예전 파일을 쓰지 않게 합니다.
- 연구 카드 그림은 모두 화면에서 바로 계산합니다. `assets/figures.js`: 휘젓는 Cahn–Hilliard(`mix`), 방울 속 순환을 따라가는 입자(`beads`), 공간 SIRS 감염 파동(`wave`). `assets/drop.js`: 3차원 물방울이 공 모양 장애물을 지나가는 유체 계산. `assets/spinodal.svg`는 WebGL2를 쓸 수 없을 때의 첫 카드 배경입니다(`node tools/spinodal.js`).

## 첫 화면 시뮬레이션

첫 화면의 물방울은 보존형 Allen–Cahn 방정식과 비압축 Navier–Stokes 방정식을 결합해 브라우저에서 실시간으로 푼 결과입니다.

$$\frac{\partial \phi}{\partial t} + \nabla\cdot(\mathbf{u}\phi) = M\left[-\frac{F'(\phi)}{\varepsilon^2} + \Delta\phi + \beta(t)\sqrt{2F(\phi)}\right]$$

$$\frac{\partial \mathbf{u}}{\partial t} + (\mathbf{u}\cdot\nabla)\mathbf{u} = -\nabla p + \nu\Delta\mathbf{u} + \sigma\mu\nabla\phi + \mathbf{f} - r\mathbf{u}, \qquad \nabla\cdot\mathbf{u} = 0$$

엇갈린 격자와 투영법을 쓰며, 좌우 벽에서 $\mathbf{u}\cdot\mathbf{n}=0$, $\partial\phi/\partial n=0$이고 위아래는 주기 경계입니다. 중력이 켜지면 화면 아래로 빠진 유체를 보이지 않는 구간에서 모아, 같은 양의 새 방울로 위에서 다시 내립니다. $\mathbf{f}$는 파란 유체에만 걸리는 중력으로, 처음에는 0이고 첫 화면을 클릭할 때마다 켜지고 꺼집니다. 이름과 소개 글자는 장애물로, 글자 둘레에서도 $\mathbf{u}\cdot\mathbf{n}=0$이고 그 안은 $\phi=-1$로 유지합니다. 코드는 `assets/phase.js`에 있습니다.
