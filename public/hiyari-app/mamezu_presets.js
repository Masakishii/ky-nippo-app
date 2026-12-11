/**
 * 現場システム 3アプリ共通マスター ＆ 共通描画エンジン（重複ゼロ厳選版）
 */
(function(global) {
  'use strict';

  const STYLE_DEFS = {
    dimExtStyles: [
      { id: 'arrow_in',       label: '① ▶◀ 内向き黒三角' },
      { id: 'arrow_out',      label: '② ◀▶ 外向き黒三角' },
      { id: 'open_in',        label: '③ ▷◁ 内向き白抜き' },
      { id: 'open_out',       label: '④ ◁▷ 外向き白抜き' },
      { id: 'sharp_in',       label: '⑤ ＞＜ 内向き鋭角' },
      { id: 'sharp_out',      label: '⑥ ＜＞ 外向き鋭角' },
      { id: 'stealth_in',     label: '⑦ ➤◀ ステルス内向' },
      { id: 'double_in',      label: '⑧ ⏩⏪ 二重進行' },
      { id: 'tick_45',        label: '⑨ ／ 建築斜線45°' },
      { id: 'tick_135',       label: '⑩ ＼ 逆建築斜線' },
      { id: 'cross_x',        label: '⑪ × 交差バツ印' },
      { id: 'dot_filled',     label: '⑫ ● 黒丸点' },
      { id: 'circle_open',    label: '⑬ ○ 白丸点' },
      { id: 'bullseye',       label: '⑭ ◉ 二重丸' },
      { id: 'square_filled',  label: '⑮ ■ 黒四角' },
      { id: 'square_open',    label: '⑯ □ 白四角' },
      { id: 'diamond_filled', label: '⑰ ◆ 黒ひし形' },
      { id: 'diamond_open',   label: '⑱ ◇ 白ひし形' },
      { id: 'wall_stop',      label: '⑲ ｜ 垂直太止線' },
      { id: 'pierce_ext',     label: '⑳ ⇸ 境界突き抜け' }
    ],
    dimGuideStyles: [
      { id: 'short',  label: '補助線:短' },
      { id: 'long',   label: '補助線:長' },
      { id: 'center', label: '一点鎖線' },
      { id: 'dashed', label: '破線補助' },
      { id: 'none',   label: '補助線なし' }
    ],
    textBoxStyles: [
      { id: 'none',       label: '枠線なし（白フチ文字）' },
      { id: 'solid',      label: '① 実線枠（白背景）' },
      { id: 'double',     label: '② 二重線枠' },
      { id: 'dashed',     label: '③ 破線枠' },
      { id: 'dotted',     label: '④ 点線枠' },
      { id: 'pill',       label: '⑤ 角丸カプセル枠' },
      { id: 'cloud',      label: '⑥ もこもこ雲枠' },
      { id: 'zigzag',     label: '⑦ ギザギザ集中線枠' },
      { id: 'callout',    label: '⑧ 吹き出し枠' },
      { id: 'bracket',    label: '⑨ 四隅カギ括弧枠' },
      { id: 'badge',      label: '⑩ ベタ塗り反転帯' },
      { id: 'arrow_head', label: '⑪ ↦ 矢印見出し枠 ⇥' },
      { id: 'sumi_box',   label: '⑫ 【 隅付き括弧枠 】' },
      { id: 'stop_band',  label: '⑬ 🛑 STOP警告帯' }
    ],
    hatchPatterns: [
      { id: 'diag45',     label: '① 45°右上がり斜線' },
      { id: 'diag135',    label: '② 135°左上がり斜線' },
      { id: 'cross',      label: '③ クロス網目 (45×135)' },
      { id: 'grid',       label: '④ 正方格子メッシュ' },
      { id: 'horiz',      label: '⑤ 水平平行線（水面/盛土）' },
      { id: 'vert',       label: '⑥ 垂直平行線（壁/柱）' },
      { id: 'dots',       label: '⑦ ドット点描（砂/モルタル）' },
      { id: 'concrete',   label: '⑧ コンクリート（砕石＋点）' },
      { id: 'brick',      label: '⑨ レンガ・ブロック積み' },
      { id: 'insulation', label: '⑩ 断熱材（連続波ジグザグ）' },
      { id: 'gravel',     label: '⑪ 砕石・割栗石（三角礫）' },
      { id: 'wood',       label: '⑫ 木材・合板（木目年輪）' }
    ],
    lineStyles: [
      { id: 'solid',        label: '① 実線 ━━' },
      { id: 'double',       label: '② 二重線 ══（壁・管路）' },
      { id: 'triple',       label: '③ 三重線 ☰（複合壁）' },
      { id: 'wavy',         label: '④ 波線 〰️（省略・水面）' },
      { id: 'zigzag',       label: '⑤ ギザギザ線 ⚡（破断）' },
      { id: 'scallop',      label: '⑥ もこもこ雲線 ☁️' },
      { id: 'thick_thin',   label: '⑦ 太細複合線 ▬─' },
      { id: 'rail',         label: '⑧ 線路・目盛り線 ╪╪' },
      { id: 'dashed',       label: '⑨ 破線 ╌╌（隠れ線）' },
      { id: 'dashdot',      label: '⑩ 一点鎖線 ╍╍（通り芯）' },
      { id: 'dashdot2',     label: '⑪ 二点鎖線 ╍··╍（敷地境界）' },
      { id: 'pipe_water',   label: '⑫ 給水管線 ━W━' },
      { id: 'pipe_drain',   label: '⑬ 排水管線 ╌D╌' },
      { id: 'elec_wire',    label: '⑭ 電気配線・雷線 ━⚡━' },
      { id: 'weld_fillet',  label: '⑮ 隅肉溶接連続線 ▲▲▲' },
      { id: 'earth_ground', label: '⑯ 地盤・GL線 〒〒〒' },
      { id: 'fence_x',      label: '⑰ 仮囲い・柵線 ×━×' },
      { id: 'arrow_flow',   label: '⑱ 方向矢印連続線 ➤━➤' }
    ],
    dashPatterns: [
      { id: 'none',        label: '破線指定: 線種に従う',       mult: null },
      { id: 'dash_s',      label: '01. 細かめ破線',            mult: [1.6, 1.2] },
      { id: 'dash_m',      label: '02. 標準破線',              mult: [3.5, 2.2] },
      { id: 'dash_l',      label: '03. 長め破線',              mult: [6.5, 3.0] },
      { id: 'dot_m',       label: '06. 標準点線',              mult: [0.9, 2.5] },
      { id: 'dashdot1',    label: '08. 一点鎖線（標準）',      mult: [5.5, 1.6, 0.8, 1.6] },
      { id: 'dashdot2',    label: '10. 二点鎖線（標準）',      mult: [5.5, 1.4, 0.8, 1.4, 0.8, 1.4] }
    ],
    arrowTypes: [
      { id: 'none',         label: 'なし' },
      { id: 'filled',       label: '① ▶ 黒三角矢印' },
      { id: 'open',         label: '② ▷ 白三角矢印' },
      { id: 'sharp',        label: '③ ＞ 鋭角矢印' },
      { id: 'stealth',      label: '④ ➤ ステルス矢印' },
      { id: 'harpoon',      label: '⑤ ⇀ 片羽根矢印' },
      { id: 'double_arrow', label: '⑥ ⏩ 二重矢印' },
      { id: 'circle',       label: '⑦ ● 黒丸' },
      { id: 'open_circle',  label: '⑧ ○ 白丸' },
      { id: 'square',       label: '⑨ ■ 黒四角' },
      { id: 'diamond',      label: '⑩ ◆ ひし形' },
      { id: 'arch_tick',    label: '⑪ ／ 建築斜線' },
      { id: 'bar',          label: '⑫ ｜ 垂直止線' }
    ]
  };

  const TABLE_TEMPLATES = {
    basic_3x3: {
      name: '01. 標準 3×3 確認表',
      rows: 3, cols: 3, w: 300, h: 120,
      headerBgColor: '#e2e8f0', headerColBgColor: '', tableBgColor: '#ffffff', tableTextColor: '#0f172a', tableBorderColor: '#0f172a',
      cells: [['項目', '基準値', '実測・確認'], ['かぶり厚', '40mm以上', ''], ['配筋ピッチ', '@200', '']]
    },
    rebar_list: {
      name: '02. 配筋・鉄筋リスト (合計=SUM付)',
      rows: 5, cols: 4, w: 360, h: 185,
      headerBgColor: '#dbeafe', headerColBgColor: '', tableBgColor: '#ffffff', tableTextColor: '#0f172a', tableBorderColor: '#1e3a8a',
      cells: [
        ['部位・符号', '鉄筋径', '本数', '長さ(m)'],
        ['上端主筋', 'D16', '4', '4.5'],
        ['下端主筋', 'D16', '4', '4.5'],
        ['あばら筋', 'D10', '22', '1.8'],
        ['合計', '-', '=SUM(C2:C4)', '=SUM(D2:D4)']
      ]
    },
    dekigata: {
      name: '03. 出来形管理・実測比較 (差計算付)',
      rows: 5, cols: 4, w: 380, h: 185,
      headerBgColor: '#dcfce7', headerColBgColor: '', tableBgColor: '#ffffff', tableTextColor: '#0f172a', tableBorderColor: '#14532d',
      cells: [
        ['測定項目', '設計値(mm)', '実測値(mm)', '差(実-設)'],
        ['基礎幅 B', '1200', '1204', '=C2-B2'],
        ['基礎高 H', '600', '598', '=C3-B3'],
        ['天端レベル', '0', '+2', '=C4-B4'],
        ['平均差', '-', '-', '=AVERAGE(D2:D4)']
      ]
    },
    material_calc: {
      name: '04. 資材数量・金額拾い出し表',
      rows: 5, cols: 4, w: 380, h: 185,
      headerBgColor: '#fef3c7', headerColBgColor: '', tableBgColor: '#ffffff', tableTextColor: '#0f172a', tableBorderColor: '#78350f',
      cells: [
        ['資材・部材名', '数量', '単価', '金額'],
        ['単管パイプ 3m', '12', '1500', '=B2*C2'],
        ['直交クランプ', '24', '250', '=B3*C3'],
        ['足場板 4m', '6', '2800', '=B4*C4'],
        ['合計金額', '=SUM(B2:B4)', '-', '=SUM(D2:D4)']
      ]
    },
    ky_check: {
      name: '05. KY危険予知・安全点検表',
      rows: 4, cols: 3, w: 420, h: 165,
      headerBgColor: '#fee2e2', headerColBgColor: '', tableBgColor: '#ffffff', tableTextColor: '#0f172a', tableBorderColor: '#991b1b',
      cells: [
        ['作業内容', '予想される危険', '安全対策・確認'],
        ['開口部周辺作業', '踏み抜き・墜落', '手すり・養生フタ固定'],
        ['重機旋回作業', '接触・挟まれ', '誘導員配置・立入禁止'],
        ['資材揚重・運搬', '荷崩れ・腰痛', '介錯ロープ・2人運搬']
      ]
    },
    schedule: {
      name: '06. 工程・作業手順タイムテーブル',
      rows: 4, cols: 3, w: 390, h: 160,
      headerBgColor: '#e0e7ff', headerColBgColor: '', tableBgColor: '#ffffff', tableTextColor: '#0f172a', tableBorderColor: '#312e81',
      cells: [
        ['時間帯', '作業工程', '使用重機・確認'],
        ['08:00〜10:00', '墨出し・資材搬入', 'ラフタークレーン'],
        ['10:00〜15:00', '配筋・型枠組立', 'かぶり厚・スペーサー'],
        ['15:00〜17:00', '自主検査・片付け', 'チェックリスト確認']
      ]
    },
    spec_2col: {
      name: '07. 2列 仕様・諸元スペック表 (左見出し)',
      rows: 5, cols: 2, w: 320, h: 180,
      headerBgColor: '#334155', headerColBgColor: '#f1f5f9', tableBgColor: '#ffffff', tableTextColor: '#0f172a', tableBorderColor: '#334155',
      cellStyles: { '0_0': { text: '#ffffff' }, '0_1': { text: '#ffffff' } },
      cells: [
        ['仕様項目', '設計条件・規格'],
        ['コンクリート強度', 'Fc24 (呼び強度27)'],
        ['スランプ / 骨材', '18cm / 20mm'],
        ['使用鉄筋種別', 'SD295A / SD345'],
        ['最小かぶり厚', '土に接する部分 60mm']
      ]
    },
    blackboard: {
      name: '08. 工事写真黒板・管理ラベル',
      rows: 4, cols: 2, w: 300, h: 155,
      headerBgColor: '#065f46', headerColBgColor: '#ecfdf5', tableBgColor: '#ffffff', tableTextColor: '#0f172a', tableBorderColor: '#064e3b',
      cellStyles: { '0_0': { text: '#ffffff' }, '0_1': { text: '#ffffff' } },
      cells: [
        ['工事名', '〇〇新築工事'],
        ['工種', '基礎配筋・型枠工'],
        ['測点・部位', 'X1-Y2 独立基礎 F1'],
        ['確認事項', '主筋径・ピッチ・かぶり厚']
      ]
    }
  };

  const PRESET_CATEGORIES_8 = [
    { id: 'foundation', label: '基礎・地盤・杭' },
    { id: 'rc', label: 'RC躯体・配筋' },
    { id: 'steel', label: '鉄骨・溶接・金物' },
    { id: 'exterior', label: '防水・屋根・外壁' },
    { id: 'interior', label: '内装・開口・階段' },
    { id: 'hvac_plumb', label: '給排水・衛生・空調' },
    { id: 'elec', label: '電気・通信・計装' },
    { id: 'civil_safety', label: '仮設・安全・土木測量' }
  ];

  // 重複ゼロの厳選ユニーク略図160種（8工種×各20種・すべて別名称・別図形レイアウト）
  const UNIQUE_PRESETS_160 = [
    { key: 'blank', cat: 'foundation', name: '⬜ 000. 白紙クリア（リセット）', desc: 'キャンバスを真っ白にリセットします', shape: 'blank', note: '' },
    // 1. 基礎・地盤・杭 (20種)
    { key: 'f_01', cat: 'foundation', name: '001. 独立フーチング基礎断面', desc: '捨てコン・砕石・基礎幅確認', shape: 'footing', note: '捨てコン t=50 / 砕石 t=150' },
    { key: 'f_02', cat: 'foundation', name: '002. 布基礎立ち上がり断面', desc: '立ち上がり幅・かぶり確認', shape: 'strip_footing', note: '立上り幅 150mm 確認' },
    { key: 'f_03', cat: 'foundation', name: '003. べた基礎耐圧盤配筋', desc: '上下主筋ピッチ・ハンチ確認', shape: 'mat', note: '上下主筋 D13@200' },
    { key: 'f_04', cat: 'foundation', name: '004. 既製杭 杭頭補強詳細', desc: '杭頭定着長・中詰め確認', shape: 'pile', note: '杭頭定着長 40d以上' },
    { key: 'f_05', cat: 'foundation', name: '005. 地中梁貫通スリーブ補強', desc: 'ダイヤ斜め筋・離隔確認', shape: 'sleeve', note: 'ダイヤ斜め筋 4-D13' },
    { key: 'f_06', cat: 'foundation', name: '006. L型擁壁断面・水抜き穴', desc: '底版幅・水抜きパイプ勾配', shape: 'retaining', note: '水抜き穴 VP50 @2.0m' },
    { key: 'f_07', cat: 'foundation', name: '007. 根切り掘削法面・釜場排水', desc: '掘削勾配・砕石敷均し厚', shape: 'excavation', note: '法面勾配・砕石転圧確認' },
    { key: 'f_08', cat: 'foundation', name: '008. 基礎通り芯・アンカー配置平面', desc: 'X-Y通り芯交点とアンカー芯ズレ', shape: 'plan', note: 'アンカー芯ズレ ±2mm以内' },
    { key: 'f_09', cat: 'foundation', name: '009. 基礎断熱・防湿フィルム納まり', desc: '防湿シート重ね代150mm', shape: 'section', note: '防湿シート重ね代 150mm以上' },
    { key: 'f_10', cat: 'foundation', name: '010. ピット内人通口・補強筋詳細', desc: '人通口開口幅600×H800', shape: 'opening', note: '人通口周囲補強筋確認' },
    { key: 'f_11', cat: 'foundation', name: '011. 場所打ちコンクリート杭 鉄筋籠', desc: '主筋・帯筋・スペーサー配置', shape: 'pile', note: '鉄筋籠かぶり 75mm以上' },
    { key: 'f_12', cat: 'foundation', name: '012. 柱状地盤改良（ソイルセメント）', desc: '改良径・杭心位置・天端処理', shape: 'pile', note: '改良天端レベル確認' },
    { key: 'f_13', cat: 'foundation', name: '013. 表層地盤改良・転圧厚さ断面', desc: '改良厚・締固め密度確認', shape: 'excavation', note: '表層改良厚 t=500 確認' },
    { key: 'f_14', cat: 'foundation', name: '014. 親杭横矢板 土留め壁断面', desc: 'H形鋼親杭・木矢板・切梁', shape: 'retaining', note: '横矢板隙間裏込め確認' },
    { key: 'f_15', cat: 'foundation', name: '015. 鋼矢板（シートパイル）打設平面', desc: '継手噛み合わせ・腹起し', shape: 'plan', note: '鋼矢板継手噛み合わせ確認' },
    { key: 'f_16', cat: 'foundation', name: '016. エレベーターピット防水・配筋', desc: 'ピット底版下がり・止水板', shape: 'mat', note: 'ピット底版かぶり 60mm以上' },
    { key: 'f_17', cat: 'foundation', name: '017. 二重スラブ・湧水ピット排水溝', desc: 'ピット内水勾配・ポンプ桝', shape: 'slope_pipe', note: 'ピット排水勾配 1/100' },
    { key: 'f_18', cat: 'foundation', name: '018. 基礎梁ハンチ部・主筋定着詳細', desc: 'ハンチ勾配1:3・スターラップ', shape: 'beam_joint', note: 'ハンチ部あばら筋密配筋' },
    { key: 'f_19', cat: 'foundation', name: '019. 境界際・偏心フーチング基礎', desc: '敷地境界離隔・地中梁ねじれ補強', shape: 'strip_footing', note: '隣地境界離隔・偏心補強' },
    { key: 'f_20', cat: 'foundation', name: '020. 深基礎（段差基礎）立ち上がり納まり', desc: '安息角30°以内・段差補強筋', shape: 'stair', note: '深基礎安息角 30°以内確認' },

    // 2. RC躯体・配筋 (20種)
    { key: 'rc_01', cat: 'rc', name: '021. RC柱断面（主筋・帯筋・かぶり）', desc: '帯筋フック135°・かぶり40mm', shape: 'rebar', note: 'かぶり厚 40mm以上確保' },
    { key: 'rc_02', cat: 'rc', name: '022. RC大梁・小梁仕口部配筋', desc: '端部フープ密配筋間隔確認', shape: 'beam_joint', note: '仕口部帯筋 @100 確認' },
    { key: 'rc_03', cat: 'rc', name: '023. スラブ配筋（上下端筋・馬）', desc: '馬スペーサー配置間隔確認', shape: 'mat', note: '馬スペーサー @900配置' },
    { key: 'rc_04', cat: 'rc', name: '024. スラブ開口45°斜め補強筋', desc: '四隅斜め補強筋・定着長', shape: 'opening', note: '開口補強筋 2-D13' },
    { key: 'rc_05', cat: 'rc', name: '025. 打ち継ぎ目・止水板処理詳細', desc: 'レイタンス除去・止水板中央設置', shape: 'section', note: '打継面清掃・止水板確認' },
    { key: 'rc_06', cat: 'rc', name: '026. RC耐力壁・開口周囲補強筋', desc: '縦横配筋ピッチ・開口補強', shape: 'wall_rebar', note: '壁縦横筋 D10@200ダブル' },
    { key: 'rc_07', cat: 'rc', name: '027. 鉄筋ガス圧接・機械式継手', desc: '膨らみ径1.4d以上・偏心確認', shape: 'rebar_lap', note: '圧接膨らみ径 1.4d以上' },
    { key: 'rc_08', cat: 'rc', name: '028. 片持ちスラブ・バルコニー配筋', desc: '上端主筋位置・かぶり厚厳守', shape: 'cantilever', note: '上端筋下がり防止スペーサー' },
    { key: 'rc_09', cat: 'rc', name: '029. 型枠セパレーター・Pコン配置', desc: 'フォームタイ締付・桟木間隔', shape: 'formwork', note: 'セパ間隔 @600以内' },
    { key: 'rc_10', cat: 'rc', name: '030. 柱頭・梁主筋定着折り曲げ詳細', desc: '投影定着長・余長確認', shape: 'footing', note: '梁主筋定着長 35d以上' },
    { key: 'rc_11', cat: 'rc', name: '031. 柱主筋段落とし・絞り詳細', desc: '絞り勾配1/6以下・帯筋補強', shape: 'pile', note: '主筋絞り勾配 1/6以下' },
    { key: 'rc_12', cat: 'rc', name: '032. 梁貫通スリーブ・市販補強金物', desc: '梁せい1/3以下・端部離隔距離', shape: 'sleeve', note: '梁端部より 1.5D以上離隔' },
    { key: 'rc_13', cat: 'rc', name: '033. ボイドスラブ配筋・浮き上がり防止', desc: 'ボイド管固定バンド・上下筋', shape: 'mat', note: 'ボイド管浮上り防止結束' },
    { key: 'rc_14', cat: 'rc', name: '034. RC階段スラブ配筋・ササラ納まり', desc: '折れ点主筋交差・段型枠高さ', shape: 'stair', note: '階段折れ点主筋交差定着' },
    { key: 'rc_15', cat: 'rc', name: '035. スラブ型枠支保工（パイプサポート）', desc: '水平つなぎ2方向・ジャッキベース', shape: 'scaffold', note: '支保工水平つなぎ 2方向設置' },
    { key: 'rc_16', cat: 'rc', name: '036. コンクリート打設順序・打重ね時間', desc: 'コールドジョイント防止・バイブ挿入', shape: 'plan', note: '打重ね時間外気温25℃以下150分' },
    { key: 'rc_17', cat: 'rc', name: '037. 打放しコンクリート目地棒・Pコン', desc: '面木・目地棒割付・剥離剤塗布', shape: 'wall_rebar', note: 'Pコン割付・面木精度確認' },
    { key: 'rc_18', cat: 'rc', name: '038. 誘発目地・ひび割れ制御断面', desc: '断面欠損率20%以上・シーリング', shape: 'sealing', note: '誘発目地深さ・シーリング充填' },
    { key: 'rc_19', cat: 'rc', name: '039. 増打ちコンクリート・あと施工アンカー', desc: '目荒らし・差筋アンカー引張試験', shape: 'bolt_plate', note: '目荒らし・差筋定着深さ確認' },
    { key: 'rc_20', cat: 'rc', name: '040. 屋上スラブ水勾配・天端押さえ', desc: '金ゴテ押さえ・天端レベラー確認', shape: 'slope_pipe', note: 'スラブ天端レベル ±3mm以内' },

    // 3. 鉄骨・溶接・金物 (20種)
    { key: 'st_01', cat: 'steel', name: '041. 鉄骨柱脚ベースプレート詳細', desc: '無収縮モルタル・アンカー2重ナット', shape: 'footing', note: 'ベース下グラウト充填' },
    { key: 'st_02', cat: 'steel', name: '042. 鉄骨大梁高力ボルト摩擦接合', desc: '一次締め・マーキング・軸力確認', shape: 'bolt_plate', note: 'ボルト本数・マーキング確認' },
    { key: 'st_03', cat: 'steel', name: '043. 鉄骨梁貫通孔補強リング詳細', desc: '補強リング全周隅肉溶接脚長', shape: 'sleeve', note: '補強リング全周溶接' },
    { key: 'st_04', cat: 'steel', name: '044. デッキプレート・頭付きスタッド', desc: '打抜き溶接高さ・曲げ試験', shape: 'deck_stud', note: 'スタッド溶接高さ確認' },
    { key: 'st_05', cat: 'steel', name: '045. 鉄骨階段ささら桁・段板詳細', desc: '蹴上・踏面寸法・溶接確認', shape: 'stair', note: '蹴上・踏面寸法確認' },
    { key: 'st_06', cat: 'steel', name: '046. 柱・梁仕口ダイアフラム溶接', desc: '裏当て金・エンドタブ処理', shape: 'beam_joint', note: 'UT探傷検査・エンドタブ処理' },
    { key: 'st_07', cat: 'steel', name: '047. ターンバックルブレース接合部', desc: 'ガセットプレート・ゆるみ止め', shape: 'brace', note: 'ブレース張り具合・ナット確認' },
    { key: 'st_08', cat: 'steel', name: '048. 外壁ALC・カーテンウォール取付金物', desc: 'スライド金物・溶接防錆塗装', shape: 'section', note: '溶接部ジンクリッチ防錆塗装' },
    { key: 'st_09', cat: 'steel', name: '049. 耐火被覆（ロックウール吹付）厚', desc: '柱・梁吹付厚さピン確認', shape: 'rebar', note: '耐火被覆厚 25mm以上' },
    { key: 'st_10', cat: 'steel', name: '050. 鉄骨建て方ワイヤー・建入れ直し', desc: '下げ振り・トランシット垂直確認', shape: 'scaffold', note: '柱垂直度 1/1000以内' },
    { key: 'st_11', cat: 'steel', name: '051. アンカーボルト位置固定テンプレート', desc: '型枠固定フレーム・ネジ山養生', shape: 'plan', note: 'アンカー出寸法・垂直度確認' },
    { key: 'st_12', cat: 'steel', name: '052. 露出柱脚・根巻きコンクリート補強', desc: '根巻き高さ・フープ筋配置', shape: 'pile', note: '根巻きコンクリート高さ確認' },
    { key: 'st_13', cat: 'steel', name: '053. H形鋼小梁・ガセットプレート溶接', desc: 'スカラップ処理・溶接脚長サイズ', shape: 'bolt_plate', note: '隅肉溶接脚長 6mm以上' },
    { key: 'st_14', cat: 'steel', name: '054. エレクションピース・仮ボルト締結', desc: '建て方時仮ボルト全数締付', shape: 'opening', note: '仮ボルト全数締付・落下防止' },
    { key: 'st_15', cat: 'steel', name: '055. 母屋・胴縁（C形チャンネル鋼）取付', desc: 'ピース溶接・ボルト締付間隔', shape: 'wall_rebar', note: '胴縁ピッチ・レベル確認' },
    { key: 'st_16', cat: 'steel', name: '056. 片持ち鉄骨庇・ブラケット接合', desc: 'フランジ連続溶接・水勾配確認', shape: 'cantilever', note: '庇ブラケット溶接UT確認' },
    { key: 'st_17', cat: 'steel', name: '057. 鉄骨建方用親綱支柱・安全ネット', desc: '梁上親綱緊張・水平ネット張り', shape: 'handrail', note: '親綱支柱取付・安全帯2丁掛け' },
    { key: 'st_18', cat: 'steel', name: '058. デッキプレート端部・止め金具納まり', desc: '梁上掛かり代50mm以上・焼抜き栓溶接', shape: 'deck_stud', note: 'デッキ掛かり代 50mm以上' },
    { key: 'st_19', cat: 'steel', name: '059. 鉄骨塗装（さび止め・上塗り膜厚）', desc: 'ケレン清掃・ボルト接合面無塗装', shape: 'sealing', note: '摩擦接合面無塗装養生確認' },
    { key: 'st_20', cat: 'steel', name: '060. クレーン揚重ピース・玉掛け角度', desc: '吊り角度60°以内・シャックル確認', shape: 'crane_plan', note: '玉掛け吊り角度 60°以内' },

    // 4. 防水・屋根・外壁 (20種)
    { key: 'ex_01', cat: 'exterior', name: '061. 屋上防水立上り・アルミ笠木納まり', desc: '立上り高さ300mm以上・端末押え', shape: 'parapet', note: '立上り高さ 300mm以上' },
    { key: 'ex_02', cat: 'exterior', name: '062. 屋上ルーフドレン・改修ドレン詳細', desc: '増張り補強・ストレーナー設置', shape: 'sleeve', note: 'ドレン周囲増張り補強' },
    { key: 'ex_03', cat: 'exterior', name: '063. サッシ周囲先張り防水テープ詳細', desc: '下枠→縦枠→上枠の重ね順', shape: 'opening', note: '防水テープ重ね代 50mm以上' },
    { key: 'ex_04', cat: 'exterior', name: '064. 外壁縦目地・2面接着シーリング', desc: 'ボンドブレーカー・充填深さ', shape: 'sealing', note: '2面接着ボンドブレーカー' },
    { key: 'ex_05', cat: 'exterior', name: '065. バルコニー側溝・水勾配断面', desc: '水勾配1/100・巾木防水立上り', shape: 'stair', note: '側溝勾配 1/100 確認' },
    { key: 'ex_06', cat: 'exterior', name: '066. 折板屋根・タイトフレーム緊結', desc: '剣先ボルト締付・ケラバ包み', shape: 'deck_stud', note: 'タイトフレーム溶接・緊結' },
    { key: 'ex_07', cat: 'exterior', name: '067. 外壁通気胴縁・防虫網・水切り', desc: '土台水切り離隔・通気層確保', shape: 'section', note: '通気層 18mm以上確保' },
    { key: 'ex_08', cat: 'exterior', name: '068. 屋上設備架台・防水巻上げ処理', desc: '架台基礎防水立上り・保護マット', shape: 'footing', note: '架台基礎周囲防水巻上げ' },
    { key: 'ex_09', cat: 'exterior', name: '069. エキスパンションジョイント（EXP.J）', desc: '可動クリアランス・止水シート', shape: 'exp_joint', note: '可動クリアランス確保' },
    { key: 'ex_10', cat: 'exterior', name: '070. 外壁タイル張り・伸縮調整目地', desc: '下地モルタル厚・打診確認', shape: 'wall_rebar', note: '伸縮調整目地 @3〜4m' },
    { key: 'ex_11', cat: 'exterior', name: '071. 塩ビシート防水・絶縁工法ディスク', desc: '固定ディスク間隔・熱融着幅', shape: 'plan', note: 'シート熱融着幅 40mm以上' },
    { key: 'ex_12', cat: 'exterior', name: '072. ウレタン塗膜防水・通気緩衝シート', desc: '脱気筒設置位置・塗布膜厚確認', shape: 'mat', note: '脱気筒設置・塗膜厚確認' },
    { key: 'ex_13', cat: 'exterior', name: '073. 屋上保護コンクリート・伸縮目地', desc: '目地割付@3.0m・クッション材', shape: 'grid_plan', note: '保護コン伸縮目地 @3.0m' },
    { key: 'ex_14', cat: 'exterior', name: '074. 外壁貫通パイプ周り・止水シール処理', desc: 'スリーブ周囲プライマー・シール充填', shape: 'sleeve', note: '貫通管周り止水シール充填' },
    { key: 'ex_15', cat: 'exterior', name: '075. 軒天換気口・防火ダンパー納まり', desc: '軒天ボード目地・換気有効面積', shape: 'ceiling', note: '軒天換気口防火仕様確認' },
    { key: 'ex_16', cat: 'exterior', name: '076. 金属縦葺き屋根（立平葺き）棟納まり', desc: '棟包み・エプロン面戸・捨水切り', shape: 'cantilever', note: '棟部捨水切り・面戸設置' },
    { key: 'ex_17', cat: 'exterior', name: '077. 窯業系サイディング・出隅・中間水切り', desc: '通気金具留め・釘頭タッチアップ', shape: 'section', note: '通気層連続・釘頭補修確認' },
    { key: 'ex_18', cat: 'exterior', name: '078. ALCパネル外壁・ロッキング工法目地', desc: 'パネル間目地幅・バックアップ材', shape: 'sealing', note: 'ALC目地シール厚 10mm以上' },
    { key: 'ex_19', cat: 'exterior', name: '079. 外部階段・踊り場ノンスリップ金物', desc: '段鼻金物固定・水切り勾配', shape: 'stair', note: '段鼻ノンスリップ・水勾配' },
    { key: 'ex_20', cat: 'exterior', name: '080. 屋上ハト小屋（配管立上り囲い）防水', desc: 'フード取付・防水立上り250mm', shape: 'parapet', note: 'ハト小屋防水立上り 250mm' },

    // 5. 内装・開口・階段 (20種)
    { key: 'in_01', cat: 'interior', name: '081. LGS軽量鉄骨間仕切壁断面', desc: 'スタッド@303・PB12.5×2枚千鳥', shape: 'section', note: 'PB12.5×2枚 千鳥張り' },
    { key: 'in_02', cat: 'interior', name: '082. 天井吊りボルト・耐震ブレース', desc: '吊りボルト@900・壁際クリアランス', shape: 'ceiling', note: '耐震ブレース・壁際隙間' },
    { key: 'in_03', cat: 'interior', name: '083. 階段蹴上・踏面・手すり高さ寸法', desc: '蹴上・踏面・手すり800mm確認', shape: 'stair', note: '蹴上180 / 踏面260 / 手すりH800' },
    { key: 'in_04', cat: 'interior', name: '084. 防火戸枠・鋼製建具モルタル充填', desc: '枠周囲密実充填・建付け確認', shape: 'opening', note: '枠周囲モルタル密実充填' },
    { key: 'in_05', cat: 'interior', name: '085. OAフロア・二重床支持脚納まり', desc: 'レベル調整・壁際際根太補強', shape: 'mat', note: '床レベル・際根太補強確認' },
    { key: 'in_06', cat: 'interior', name: '086. 界壁（遮音壁）スラブ下到達詳細', desc: '天井裏スラブ下までボード貼上げ', shape: 'parapet', note: '界壁スラブ下まで隙間なく施工' },
    { key: 'in_07', cat: 'interior', name: '087. 天井点検口・補強下地枠平面', desc: '450角・600角点検口位置確認', shape: 'plan', note: '点検口周囲野縁補強' },
    { key: 'in_08', cat: 'interior', name: '088. 屋内スロープ勾配・点字ブロック', desc: '勾配1/12以下・手すり2段', shape: 'cantilever', note: 'スロープ勾配 1/12 以下' },
    { key: 'in_09', cat: 'interior', name: '089. ユニットバス・水廻り床段差納まり', desc: 'バリアフリー段差・給排水立上げ', shape: 'piping', note: '入口枠段差 0〜3mm以内' },
    { key: 'in_10', cat: 'interior', name: '090. 断熱材（グラスウール）隙間充填', desc: '防湿層連続・コンセント周り処理', shape: 'formwork', note: '断熱材隙間・防湿テープ確認' },
    { key: 'in_11', cat: 'interior', name: '091. 乾式二重床（パーティクルボード）端部', desc: '壁際緩衝材・支持脚接着固定', shape: 'mat', note: '壁際防振ゴム・レベル確認' },
    { key: 'in_12', cat: 'interior', name: '092. システム天井（グリッド天井）割付', desc: '照明・吹出口・感知器モジュール配置', shape: 'plan', note: 'システム天井グリッド割付確認' },
    { key: 'in_13', cat: 'interior', name: '093. 窓台・カーテンボックス下地補強', desc: '合板下地12mm・額縁チリ寸法', shape: 'ceiling', note: 'カーテンボックス下地合板補強' },
    { key: 'in_14', cat: 'interior', name: '094. トイレブース・ライニング壁断面', desc: '配管スペース幅・ライニング天端', shape: 'strip_footing', note: 'ライニング天端高さ・配管空間' },
    { key: 'in_15', cat: 'interior', name: '095. 自動ドアエンジンボックス・センサー', desc: '無目枠補強・有効開口幅確保', shape: 'opening', note: '無目枠補強・有効開口幅確認' },
    { key: 'in_16', cat: 'interior', name: '096. 防煙垂れ壁（不燃ガラス）取付詳細', desc: '天井下500mm以上・振れ止め金具', shape: 'ceiling', note: '防煙垂れ壁下端 FL+2000以上' },
    { key: 'in_17', cat: 'interior', name: '097. 幅木（ソフト幅木・木幅木）出隅入隅', desc: '床仕上げ材との取り合い・接着確認', shape: 'section', note: '幅木入隅突き付け・接着確認' },
    { key: 'in_18', cat: 'interior', name: '098. フローリング直張り・遮音等級L45', desc: '専用ウレタンボンド・壁際隙間', shape: 'mat', note: '遮音フローリング壁際隙間確保' },
    { key: 'in_19', cat: 'interior', name: '099. シャッターボックス・点検口納まり', desc: 'スラット軌跡・ガイドレール埋め込み', shape: 'shutter', note: 'シャッター点検口位置確認' },
    { key: 'in_20', cat: 'interior', name: '100. 建具戸当たり・ドアクローザー補強', desc: '枠内補強プレート・開閉軌跡干渉', shape: 'door_plan', note: 'ドア開閉軌跡・干渉確認' },

    // 6. 給排水・衛生・空調 (20種)
    { key: 'hp_01', cat: 'hvac_plumb', name: '101. 給水・排水管平面系統図', desc: '給水・排水離隔・バルブ位置', shape: 'piping', note: '給水・排水離隔確認' },
    { key: 'hp_02', cat: 'hvac_plumb', name: '102. 排水横引き管・勾配1/100断面', desc: '管径別勾配・吊りバンド間隔', shape: 'slope_pipe', note: '排水勾配 1/100 確保' },
    { key: 'hp_03', cat: 'hvac_plumb', name: '103. 防火区画貫通ダンパー（FD）詳細', desc: '点検口位置・ロックウール充填', shape: 'sleeve', note: 'FD点検口・耐火充填確認' },
    { key: 'hp_04', cat: 'hvac_plumb', name: '104. 天井懐ダクト・梁下クリアランス', desc: '角ダクト・冷媒管・天井高干渉', shape: 'ceiling', note: '梁下クリアランス確保' },
    { key: 'hp_05', cat: 'hvac_plumb', name: '105. 受水槽・空調室外機防振架台', desc: '防振ゴム・アンカーボルト緊結', shape: 'footing', note: 'アンカーボルト緊結確認' },
    { key: 'hp_06', cat: 'hvac_plumb', name: '106. 屋外排水桝・インバート勾配詳細', desc: '流入管と流出管の段差・蓋高さ', shape: 'manhole', note: 'インバート平滑・蓋GL合せ' },
    { key: 'hp_07', cat: 'hvac_plumb', name: '107. 給水ポンプ周り・逆止弁・圧力計', desc: '仕切弁・ストレーナー・フレキ継手', shape: 'valve_line', note: 'バルブ開閉方向・フレキ確認' },
    { key: 'hp_08', cat: 'hvac_plumb', name: '108. 冷媒管・ドレン管保温巻き詳細', desc: '保温材継ぎ目テープ・勾配確認', shape: 'rebar_lap', note: '保温材隙間なし・ドレン勾配' },
    { key: 'hp_09', cat: 'hvac_plumb', name: '109. スプリンクラーヘッド配置離隔', desc: '壁・梁・照明器具からの離隔距離', shape: 'plan', note: '壁面離隔 100mm以上' },
    { key: 'hp_10', cat: 'hvac_plumb', name: '110. 給排水水圧試験・満水試験要領', desc: '試験圧力・保持時間・ゲージ確認', shape: 'opening', note: '水圧試験 1.75MPa / 60分' },
    { key: 'hp_11', cat: 'hvac_plumb', name: '111. 排水通気管（ループ通気・伸頂通気）', desc: '封水切れ防止・合流高さ位置', shape: 'piping', note: '通気管合流高さ FL+150以上' },
    { key: 'hp_12', cat: 'hvac_plumb', name: '112. グリーストラップ（阻集器）納まり', desc: 'バスケット・トラップ深さ・蓋レベル', shape: 'manhole', note: 'グリーストラップ蓋レベル確認' },
    { key: 'hp_13', cat: 'hvac_plumb', name: '113. 屋内消火栓ボックス・配管接続詳細', desc: '放水口高さ・表示灯電源・周囲離隔', shape: 'opening', note: '消火栓前障害物なし確認' },
    { key: 'hp_14', cat: 'hvac_plumb', name: '114. 全熱交換器（ロスナイ）ダクト接続', desc: '外気取入OAと排気EAの離隔距離', shape: 'plan', note: 'OA・EAガラリ離隔 2.0m以上' },
    { key: 'hp_15', cat: 'hvac_plumb', name: '115. エアコンドレンアップ・トラップ詳細', desc: '封水深さ50mm以上・掃除口設置', shape: 'slope_pipe', note: 'ドレントラップ封水深さ確認' },
    { key: 'hp_16', cat: 'hvac_plumb', name: '116. パイプシャフト（PS）内配管割付平面', desc: '給水・排水・ガス・消火管メンテ空間', shape: 'plan', note: 'PS内バルブ操作空間確保' },
    { key: 'hp_17', cat: 'hvac_plumb', name: '117. 埋設給水管・凍結深度・サヤ管ヘッダー', desc: '凍結深度以下埋設・サヤ管曲げ半径', shape: 'excavation', note: '凍結深度・埋設シート確認' },
    { key: 'hp_18', cat: 'hvac_plumb', name: '118. 衛生器具（大便器・洗面器）給排水芯', desc: '壁心・床面からの給排水芯寸法', shape: 'strip_footing', note: '便器排水芯 200mm確認' },
    { key: 'hp_19', cat: 'hvac_plumb', name: '119. 角ダクト吊り金物・耐震振れ止め', desc: 'アングル受け・全ネジ吊りピッチ', shape: 'ceiling', note: 'ダクト吊り間隔 @2.0m以内' },
    { key: 'hp_20', cat: 'hvac_plumb', name: '120. 気密試験（冷媒配管窒素加圧試験）', desc: '試験圧力4.15MPa・24時間保持', shape: 'valve_line', note: '窒素加圧 4.15MPa 圧力保持' },

    // 7. 電気・通信・計装 (20種)
    { key: 'el_01', cat: 'elec', name: '121. 強電・弱電ケーブルラック離隔断面', desc: '強電と弱電の離隔150mm以上', shape: 'ceiling', note: '強電・弱電離隔 150mm以上' },
    { key: 'el_02', cat: 'elec', name: '122. 分電盤・制御盤据付・操作スペース', desc: '盤前保守スペース600mm以上', shape: 'footing', note: '盤面操作スペース 600mm以上' },
    { key: 'el_03', cat: 'elec', name: '123. 地中埋設電線管（FEP）断面詳細', desc: '埋設深さ・保護砂・埋設表示シート', shape: 'excavation', note: '埋設シート・砕石基礎確認' },
    { key: 'el_04', cat: 'elec', name: '124. 自火報感知器・空調吹出口離隔', desc: '吹出口から1.5m以上離隔', shape: 'plan', note: '空調吹出口より 1.5m以上離隔' },
    { key: 'el_05', cat: 'elec', name: '125. コンセント・スイッチボックス取付', desc: '仕上FLからの高さ・隣室背中合せ注意', shape: 'opening', note: '取付高さ FL+300 / 通り確認' },
    { key: 'el_06', cat: 'elec', name: '126. 接地極（アース棒）埋設・抵抗測定', desc: 'D種接地100Ω以下・接続端子', shape: 'pile', note: 'D種接地抵抗 100Ω以下確認' },
    { key: 'el_07', cat: 'elec', name: '127. スラブ配管（CD・PF管）曲げ半径', desc: '管外径の6倍以上の曲げ半径', shape: 'mat', note: '曲げ半径 6D以上・結束固定' },
    { key: 'el_08', cat: 'elec', name: '128. 屋上避雷針・導線支持間隔詳細', desc: '保護角確認・導線支持@1.0m', shape: 'parapet', note: '避雷導線支持間隔 1.0m以内' },
    { key: 'el_09', cat: 'elec', name: '129. 防火区画貫通ケーブル・耐火パテ', desc: '貫通部両側パテ充填・不燃処理', shape: 'sleeve', note: '区画貫通部 耐火パテ充填' },
    { key: 'el_10', cat: 'elec', name: '130. 仮設分電盤・漏電遮断器点検図', desc: 'アース接続・感度電流15mA以下', shape: 'scaffold', note: 'ELB動作テスト・アース確認' },
    { key: 'el_11', cat: 'elec', name: '131. キュービクル高圧受電設備・離隔距離', desc: '操作面1.5m以上・点検面0.6m以上', shape: 'plan', note: 'キュービクル周囲離隔距離確認' },
    { key: 'el_12', cat: 'elec', name: '132. 非常照明・誘導灯取付高さと視認範囲', desc: '床面照度1lx以上・遮蔽物なし', shape: 'opening', note: '誘導灯視認性・非常電源確認' },
    { key: 'el_13', cat: 'elec', name: '133. 金属電線管（ねじなし・厚鋼）支持間隔', desc: 'サドル固定間隔2.0m以内・ボックス際', shape: 'piping', note: '電線管サドル支持 @2.0m以内' },
    { key: 'el_14', cat: 'elec', name: '134. 太陽光発電パネル架台・DCケーブル処理', desc: '架台風圧荷重・ケーブル保護管', shape: 'cantilever', note: 'DCケーブル紫外線保護・接地' },
    { key: 'el_15', cat: 'elec', name: '135. 情報コンセント（LAN・光）・MDF盤構成', desc: 'Cat6A曲げ半径・成端ラベル表示', shape: 'rebar_lap', note: 'LANケーブル曲げ半径・試験' },
    { key: 'el_16', cat: 'elec', name: '136. 防犯カメラ・外部センサーポール建柱', desc: '基礎根入れ深さ・防水プルボックス', shape: 'pile', note: 'ポール基礎深さ・防水ボックス' },
    { key: 'el_17', cat: 'elec', name: '137. EV充電器スタンド・専用回路配線', desc: '漏電遮断器・車止め離隔距離', shape: 'footing', note: 'EV専用回路・車止め離隔確認' },
    { key: 'el_18', cat: 'elec', name: '138. 建築化照明（コーブ・コーニス照明）納まり', desc: '造作幕板高さ・LED電源点検口', shape: 'ceiling', note: 'LED電源ボックス点検口確保' },
    { key: 'el_19', cat: 'elec', name: '139. 停電作業・検電・短絡接地手順図', desc: '開閉器開放・施錠・検電器確認', shape: 'valve_line', note: '検電実施・短絡接地器具取付' },
    { key: 'el_20', cat: 'elec', name: '140. 絶縁抵抗測定（メガー）・回路点検表', desc: '対地電圧150V以下 0.1MΩ以上', shape: 'formwork', note: '絶縁抵抗値 基準以上確認' },

    // 8. 仮設・安全・土木測量 (20種)
    { key: 'cs_01', cat: 'civil_safety', name: '141. 外部枠組足場・壁つなぎ設置図', desc: '壁つなぎ間隔・手すり中桟・幅木', shape: 'scaffold', note: '壁つなぎ・親綱・幅木確認' },
    { key: 'cs_02', cat: 'civil_safety', name: '142. 落下物防護棚（朝顔）設置詳細', desc: '跳ね出し2.0m以上・角度20°以上', shape: 'cantilever', note: '朝顔角度20°以上・隙間養生' },
    { key: 'cs_03', cat: 'civil_safety', name: '143. 移動式クレーン・敷鉄板養生計画', desc: 'アウトリガー最大張出・敷鉄板位置', shape: 'crane_plan', note: 'アウトリガー最大張出・誘導員' },
    { key: 'cs_04', cat: 'civil_safety', name: '144. 床開口部養生フタ・手すり設置図', desc: '開口部固定フタ・単管手すり囲い', shape: 'opening', note: '開口フタ固定・単管手すり設置' },
    { key: 'cs_05', cat: 'civil_safety', name: '145. 仮囲い・工事車両出入口誘導配置', desc: 'ゲート幅・誘導員2名・回転灯', shape: 'plan', note: '歩道歩行者優先・誘導員配置' },
    { key: 'cs_06', cat: 'civil_safety', name: '146. 水盛り遣り方・仮ベンチマークKBM', desc: '水杭・水貫水平・基準墨出し', shape: 'formwork', note: '基準墨・KBM高さ確認' },
    { key: 'cs_07', cat: 'civil_safety', name: '147. 脚立作業安全ルール（天板乗り禁止）', desc: '開き止めロック・天板から2段目まで', shape: 'stair', note: '天板乗り禁止・開き止め確認' },
    { key: 'cs_08', cat: 'civil_safety', name: '148. フルハーネス安全帯・親綱フック掛け', desc: '腰より高い位置へフック掛け', shape: 'beam_joint', note: '親綱フック腰上掛け徹底' },
    { key: 'cs_09', cat: 'civil_safety', name: '149. 道路側溝（U字溝）・アスファルト舗装', desc: '路盤砕石転圧・表層アスファルト厚', shape: 'manhole', note: '路盤転圧・舗装仕上げGL確認' },
    { key: 'cs_10', cat: 'civil_safety', name: '150. 玉掛け作業・介錯ロープ安全離隔', desc: '吊り荷下立入禁止・介錯ロープ保持', shape: 'brace', note: '吊り荷下立入禁止・介錯ロープ' },
    { key: 'cs_11', cat: 'civil_safety', name: '151. 溝掘削（管路埋設）簡易土留め・矢板', desc: '掘削深さ1.5m以上土留め・昇降設備', shape: 'excavation', note: '土留め支保工・昇降はしご設置' },
    { key: 'cs_12', cat: 'civil_safety', name: '152. ローリングタワー（移動式足場）安全', desc: 'アウトリガー張出・キャスターロック', shape: 'scaffold', note: '乗車移動禁止・アウトリガー張出' },
    { key: 'cs_13', cat: 'civil_safety', name: '153. 高所作業車・バケット内安全帯使用', desc: 'アウトリガー張り出し・フック掛け', shape: 'cantilever', note: 'バケット手すり乗り禁止・フック' },
    { key: 'cs_14', cat: 'civil_safety', name: '154. 重機（バックホウ）旋回半径立入禁止', desc: 'カラーコーンバー区画・誘導員合図', shape: 'crane_plan', note: '重機旋回範囲内立入禁止' },
    { key: 'cs_15', cat: 'civil_safety', name: '155. 酸素欠乏・硫化水素危険作業（ピット内）', desc: '入坑前濃度測定・換気ファン連続運転', shape: 'manhole', note: '酸素18%以上・硫化水素10ppm以下' },
    { key: 'cs_16', cat: 'civil_safety', name: '156. 溶接・溶断 火花養生シート・消火器', desc: '不燃シート受け・消火器10m以内配置', shape: 'sealing', note: '火気監視員・不燃シート養生' },
    { key: 'cs_17', cat: 'civil_safety', name: '157. 仮設電気・電工ドラム全引き出しルール', desc: 'コード巻き取り発熱防止・漏電遮断器', shape: 'piping', note: 'ドラムコード全引き出し使用' },
    { key: 'cs_18', cat: 'civil_safety', name: '158. 架空電線・高圧線近接作業離隔距離', desc: '防護管装着・監視員配置・ブーム制限', shape: 'ceiling', note: '高圧線離隔距離確保・監視員配置' },
    { key: 'cs_19', cat: 'civil_safety', name: '159. 境界杭復元・引照点（控え杭）測量', desc: '2方向以上の引照点距離・角度記録', shape: 'plan', note: '境界杭引照点2点以上確保' },
    { key: 'cs_20', cat: 'civil_safety', name: '160. 仮設階段・昇降設備・手すり幅木設置', desc: '勾配角度・踊り場設置・滑り止め', shape: 'stair', note: '昇降階段手すり・滑り止め確認' }
  ];

  function getMamezuPresetCounts() {
    const counts = { all: UNIQUE_PRESETS_160.length };
    PRESET_CATEGORIES_8.forEach(c => { counts[c.id] = 0; });
    UNIQUE_PRESETS_160.forEach(item => {
      if (item && typeof counts[item.cat] === 'number') counts[item.cat]++;
    });
    return counts;
  }

  function buildPresetObjectsUnique(key) {
    if (!key || key === 'blank') return [];
    const meta = UNIQUE_PRESETS_160.find(p => p.key === key);
    const shape = meta ? meta.shape : 'section';
    const labelMain = meta ? meta.name.replace(/^\d+\.\s*/, '') : '施工確認箇所';
    const subNote = meta && meta.note ? meta.note.split('\n')[1] || meta.note : '寸法・納まり確認';

    const c = '#0f172a', r = '#dc2626', b = '#2563eb', gy = '#64748b', gr = '#059669';
    const L = (x1, y1, x2, y2, col = c, sw = 4, ls = 'solid', a1 = 'none', a2 = 'none') => ({
      type: 'line', x1, y1, x2, y2, color: col, strokeWidth: sw, lineStyle: ls, dashPattern: 'none', arrowStart: a1, arrowEnd: a2, opacity: 100
    });
    const R = (x, y, w, h, col = c, sw = 4, ls = 'solid', fillTint = false) => ({
      type: 'rect', x, y, w, h, color: col, strokeWidth: sw, lineStyle: ls, dashPattern: 'none', fillTint, opacity: 100
    });
    const C = (x, y, w, h, col = b, sw = 4, fillTint = true) => ({
      type: 'circle', x, y, w, h, color: col, strokeWidth: sw, lineStyle: 'solid', dashPattern: 'none', fillTint, opacity: 100
    });
    const H = (x, y, w, h, pat = 'diag45', col = gy) => ({
      type: 'hatch', x, y, w, h, color: col, strokeWidth: 2, lineStyle: 'solid', dashPattern: 'none', hatchPattern: pat, opacity: 100
    });
    const LD = (x1, y1, x2, y2, text, col = r) => ({
      type: 'leader', x1, y1, x2, y2, text, color: col, textColor: '', fontSize: 20, strokeWidth: 3.5, lineStyle: 'solid', dashPattern: 'none', arrowStart: 'filled', arrowEnd: 'none', opacity: 100
    });
    const T = (x, y, text, col = c, fontSize = 21, boxStyle = 'solid') => ({
      type: 'text', x, y, text, color: col, fontSize, textBoxStyle: boxStyle, opacity: 100
    });
    const CL = (x, y, w, h, col = r) => ({
      type: 'cloud', x, y, w, h, color: col, strokeWidth: 3.5, lineStyle: 'solid', dashPattern: 'none', fillTint: false, opacity: 100
    });
    const D = (x1, y1, x2, y2, text, col = b, ext = 'arrow_in') => ({
      type: 'dimension', x1, y1, x2, y2, text, color: col, strokeWidth: 2.5, dimExtStyle: ext, dimGuideStyle: 'short', opacity: 100
    });

    if (shape === 'plan') return [L(120, 280, 840, 280, b, 3, 'dashdot'), L(480, 60, 480, 500, b, 3, 'dashdot'), R(280, 150, 400, 260, c, 4), D(280, 445, 680, 445, 'W=4,000'), T(40, 42, labelMain), LD(560, 240, 690, 120, subNote)];
    if (shape === 'footing') return [R(240, 320, 480, 95, c, 4), R(410, 130, 140, 190, c, 4), H(220, 415, 520, 36, 'concrete', gy), H(220, 451, 520, 44, 'gravel', gy), D(240, 515, 720, 515, 'B=2,400'), T(40, 42, labelMain), LD(550, 250, 680, 150, subNote)];
    if (shape === 'strip_footing') return [R(280, 340, 400, 80, c, 4), R(440, 140, 80, 200, c, 4), H(260, 420, 440, 40, 'gravel', gy), D(440, 115, 520, 115, '150'), T(40, 42, labelMain), LD(520, 240, 660, 160, subNote)];
    if (shape === 'mat') return [R(180, 310, 600, 110, c, 4), R(410, 160, 140, 150, c, 4), L(200, 335, 760, 335, r, 3.5), L(200, 395, 760, 395, b, 3.5), T(40, 42, labelMain), LD(600, 335, 700, 200, subNote)];
    if (shape === 'pile') return [R(240, 130, 480, 160, c, 4), R(380, 290, 200, 200, gy, 4, 'solid', true), L(415, 165, 415, 360, r, 4.5), L(545, 165, 545, 360, r, 4.5), T(40, 42, labelMain), LD(545, 240, 680, 150, subNote)];
    if (shape === 'retaining') return [L(280, 110, 340, 110, c, 4), L(340, 110, 380, 360, c, 4), L(380, 360, 680, 360, c, 4), L(680, 360, 680, 430, c, 4), L(280, 430, 680, 430, c, 4), L(280, 110, 280, 430, c, 4), T(40, 42, labelMain), LD(365, 260, 540, 180, subNote)];
    if (shape === 'excavation') return [L(120, 160, 240, 160, c, 4), L(240, 160, 340, 400, c, 4), L(340, 400, 620, 400, c, 4), L(620, 400, 720, 160, c, 4), L(720, 160, 840, 160, c, 4), H(340, 400, 280, 45, 'gravel', gy), T(40, 42, labelMain), LD(290, 280, 130, 230, subNote)];
    if (shape === 'rebar') return [R(260, 110, 440, 350, c, 4), R(310, 160, 340, 250, r, 4), C(315, 165, 22, 22, r), C(623, 165, 22, 22, r), C(315, 383, 22, 22, r), C(623, 383, 22, 22, r), D(260, 280, 310, 280, '40'), T(40, 42, labelMain), LD(310, 220, 120, 170, subNote, b)];
    if (shape === 'beam_joint') return [R(360, 90, 200, 400, c, 4), R(160, 210, 640, 150, c, 4), L(240, 210, 240, 360, r, 3), L(280, 210, 280, 360, r, 3), L(640, 210, 640, 360, r, 3), L(680, 210, 680, 360, r, 3), T(40, 42, labelMain), LD(640, 260, 700, 140, subNote)];
    if (shape === 'wall_rebar') return [R(220, 120, 520, 340, c, 4), L(280, 120, 280, 460, b, 2.5), L(360, 120, 360, 460, b, 2.5), L(440, 120, 440, 460, b, 2.5), L(520, 120, 520, 460, b, 2.5), L(600, 120, 600, 460, b, 2.5), L(220, 200, 740, 200, b, 2.5), L(220, 290, 740, 290, b, 2.5), L(220, 380, 740, 380, b, 2.5), T(40, 42, labelMain), LD(520, 290, 680, 160, subNote)];
    if (shape === 'rebar_lap') return [L(160, 260, 560, 260, c, 5), L(400, 285, 800, 285, r, 5), D(400, 330, 560, 330, '継手長 40d'), T(40, 42, labelMain), LD(480, 260, 600, 160, subNote)];
    if (shape === 'cantilever') return [R(200, 110, 140, 360, c, 4), R(340, 210, 380, 80, c, 4), L(240, 228, 700, 228, r, 4), T(40, 42, labelMain), LD(540, 228, 650, 140, subNote)];
    if (shape === 'formwork') return [R(360, 120, 180, 340, c, 4), L(300, 200, 600, 200, b, 3), L(300, 300, 600, 300, b, 3), L(300, 400, 600, 400, b, 3), T(40, 42, labelMain), LD(540, 200, 670, 140, subNote)];
    if (shape === 'bolt_plate') return [R(200, 210, 560, 140, c, 4), R(340, 225, 280, 110, b, 3.5), C(375, 245, 18, 18, r), C(375, 295, 18, 18, r), C(565, 245, 18, 18, r), C(565, 295, 18, 18, r), T(40, 42, labelMain), LD(565, 245, 690, 150, subNote)];
    if (shape === 'deck_stud') return [L(140, 340, 260, 340, c, 4), L(260, 340, 300, 280, c, 4), L(300, 280, 440, 280, c, 4), L(440, 280, 480, 340, c, 4), L(480, 340, 620, 340, c, 4), L(370, 280, 370, 190, r, 5), R(355, 180, 30, 12, r, 3, 'solid', true), T(40, 42, labelMain), LD(385, 210, 560, 150, subNote)];
    if (shape === 'brace') return [R(220, 120, 520, 340, c, 4), L(220, 120, 740, 460, r, 3.5), L(740, 120, 220, 460, r, 3.5), T(40, 42, labelMain), LD(580, 230, 700, 150, subNote)];
    if (shape === 'parapet') return [R(180, 360, 580, 90, c, 4), R(640, 160, 120, 200, c, 4), L(180, 354, 634, 354, b, 4), L(634, 354, 634, 180, b, 4), D(590, 180, 590, 354, 'H≥300'), T(40, 42, labelMain), LD(634, 240, 420, 150, subNote)];
    if (shape === 'sealing') return [R(220, 140, 210, 300, c, 4), R(510, 140, 210, 300, c, 4), R(430, 200, 80, 140, b, 3.5, 'solid', true), H(430, 340, 80, 60, 'dots', gy), T(40, 42, labelMain), LD(470, 250, 630, 150, subNote)];
    if (shape === 'exp_joint') return [R(180, 180, 260, 240, c, 4), R(520, 180, 260, 240, c, 4), L(420, 175, 540, 175, r, 5), D(440, 280, 520, 280, '可動隙間'), T(40, 42, labelMain), LD(480, 175, 620, 115, subNote)];
    if (shape === 'ceiling') return [R(160, 100, 640, 60, c, 4), L(280, 160, 280, 340, b, 3), L(480, 160, 480, 340, b, 3), L(680, 160, 680, 340, b, 3), L(180, 340, 780, 340, c, 4), T(40, 42, labelMain), LD(480, 250, 640, 190, subNote)];
    if (shape === 'slope_pipe') return [L(160, 230, 780, 310, r, 5), L(160, 230, 780, 230, gy, 2, 'dashed'), D(740, 230, 740, 305, '勾配1/100'), T(40, 42, labelMain), LD(460, 270, 580, 160, subNote)];
    if (shape === 'manhole') return [R(320, 160, 240, 260, c, 4), L(140, 240, 320, 240, b, 4), L(560, 280, 780, 280, b, 4), L(120, 160, 820, 160, gr, 3.5), T(40, 42, labelMain), LD(440, 260, 620, 120, subNote)];
    if (shape === 'valve_line') return [L(140, 280, 820, 280, b, 4.5), L(360, 250, 420, 310, r, 4), L(420, 250, 360, 310, r, 4), L(360, 250, 360, 310, r, 4), L(420, 250, 420, 310, r, 4), C(560, 255, 50, 50, r, 4, true), T(40, 42, labelMain), LD(390, 255, 520, 150, subNote)];
    if (shape === 'crane_plan') return [R(340, 220, 220, 110, c, 4, 'solid', true), L(300, 160, 360, 220, r, 4), L(600, 160, 540, 220, r, 4), L(300, 390, 360, 330, r, 4), L(600, 390, 540, 330, r, 4), C(220, 80, 460, 400, r, 2.5, false), T(40, 42, labelMain), LD(600, 160, 700, 110, subNote)];
    if (shape === 'opening') return [R(280, 140, 400, 280, c, 4), L(280, 140, 680, 420, r, 3.5, 'dashed'), L(680, 140, 280, 420, r, 3.5, 'dashed'), CL(260, 120, 440, 320, r), T(40, 42, labelMain), LD(620, 200, 710, 120, subNote)];
    if (shape === 'sleeve') return [R(180, 130, 600, 310, c, 4), C(410, 215, 140, 140, b, 4, true), T(40, 42, labelMain), LD(535, 255, 670, 160, subNote)];
    if (shape === 'stair') return [L(160, 440, 320, 440, c, 4), L(320, 440, 320, 350, c, 4), L(320, 350, 460, 350, c, 4), L(460, 350, 460, 260, c, 4), L(460, 260, 600, 260, c, 4), T(40, 42, labelMain), LD(460, 305, 620, 380, subNote)];
    if (shape === 'piping') return [L(140, 240, 460, 240, b, 4.5, 'pipe_water', 'circle', 'filled'), L(460, 320, 810, 320, r, 4.5, 'pipe_drain', 'none', 'filled'), T(40, 42, labelMain), LD(540, 320, 660, 210, subNote)];
    if (shape === 'scaffold') return [R(340, 110, 380, 360, c, 4), L(240, 90, 240, 470, b, 4), L(170, 90, 170, 470, b, 4), L(170, 200, 340, 200, r, 4), L(170, 340, 340, 340, r, 4), T(40, 42, labelMain), LD(240, 200, 60, 140, subNote)];
    if (shape === 'handrail') return [L(140, 360, 820, 360, c, 5), L(220, 180, 220, 360, b, 4), L(480, 180, 480, 360, b, 4), L(740, 180, 740, 360, b, 4), L(180, 185, 780, 185, r, 4), L(180, 270, 780, 270, r, 3), T(40, 42, labelMain), LD(480, 185, 620, 110, subNote)];
    if (shape === 'grid_plan') return [R(200, 120, 560, 340, c, 4), L(386, 120, 386, 460, b, 2.5, 'dashed'), L(573, 120, 573, 460, b, 2.5, 'dashed'), L(200, 290, 760, 290, b, 2.5, 'dashed'), T(40, 42, labelMain), LD(573, 290, 690, 160, subNote)];
    if (shape === 'shutter') return [R(360, 110, 160, 140, c, 4), R(425, 250, 30, 220, b, 3.5), L(220, 470, 740, 470, c, 4), T(40, 42, labelMain), LD(520, 180, 660, 120, subNote)];
    if (shape === 'door_plan') return [R(220, 240, 120, 40, c, 4), R(540, 240, 200, 40, c, 4), L(340, 260, 340, 450, b, 4), L(340, 450, 540, 260, b, 2.5, 'dashed'), T(40, 42, labelMain), LD(440, 360, 590, 420, subNote)];
    return [R(220, 290, 520, 130, c, 4), R(390, 130, 180, 160, c, 4), H(224, 294, 512, 122, 'diag45', gy), T(40, 42, labelMain), LD(480, 220, 660, 130, subNote)];
  }

  function hexToRgba(hex, alpha = 0.14) {
    const clean = String(hex || '#dc2626').replace('#', '');
    if (clean.length !== 6) return `rgba(220,38,38,${alpha})`;
    return `rgba(${parseInt(clean.slice(0, 2), 16)},${parseInt(clean.slice(2, 4), 16)},${parseInt(clean.slice(4, 6), 16)},${alpha})`;
  }

  function getDashArrayForObject(obj, sw) {
    if (obj.dashPattern && obj.dashPattern !== 'none') {
      const found = (STYLE_DEFS.dashPatterns || []).find(d => d.id === obj.dashPattern);
      if (found && Array.isArray(found.mult)) return found.mult.map(m => m * sw);
    }
    if (obj.lineStyle === 'dashed') return [sw * 3.5, sw * 2.2];
    if (obj.lineStyle === 'dashdot') return [sw * 5.5, sw * 1.6, sw * 0.8, sw * 1.6];
    if (obj.lineStyle === 'dashdot2') return [sw * 5.5, sw * 1.4, sw * 0.8, sw * 1.4, sw * 0.8, sw * 1.4];
    return [];
  }

  function getArrowTrimOffset(type, sw) {
    if (!type || type === 'none' || type === 'arch_tick' || type === 'bar') return 0;
    const s = Math.max(11, sw * 3.2);
    return type === 'filled' ? s * 0.65 : (type === 'open' ? s * 0.95 : s * 0.4);
  }

  function drawArrowMarker(ctx, type, x, y, ang, col, sw) {
    if (!type || type === 'none') return;
    const s = Math.max(11, sw * 3.2);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(1.8, sw * 0.85); ctx.setLineDash([]);
    if (type === 'filled') { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s, -s * 0.48); ctx.lineTo(-s, s * 0.48); ctx.closePath(); ctx.fill(); }
    else if (type === 'circle') { ctx.beginPath(); ctx.arc(0, 0, s * 0.36, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function drawStyledSegment(ctx, x1, y1, x2, y2, obj) {
    const col = obj.color || '#dc2626', sw = obj.strokeWidth || 3.5, ls = obj.lineStyle || 'solid';
    const ang = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 1) return;
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = sw;
    ctx.setLineDash(getDashArrayForObject(obj, sw));

    if (ls === 'double') {
      const g = Math.max(3, sw * 1.1); ctx.lineWidth = Math.max(1.5, sw * 0.65);
      ctx.beginPath(); ctx.moveTo(x1 + nx * g, y1 + ny * g); ctx.lineTo(x2 + nx * g, y2 + ny * g); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1 - nx * g, y1 - ny * g); ctx.lineTo(x2 - nx * g, y2 - ny * g); ctx.stroke();
    } else if (ls === 'fence_x') {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
      const r = Math.max(5, sw * 1.4);
      for (let d = 18; d < len - 14; d += 36) {
        const px = x1 + ux * d, py = y1 + uy * d;
        ctx.beginPath(); ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r); ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r); ctx.stroke();
      }
    } else if (ls === 'arrow_flow') {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
      for (let d = 28; d < len - 18; d += 56) drawArrowMarker(ctx, 'filled', x1 + ux * d, y1 + uy * d, ang, col, Math.max(2.5, sw * 0.8));
    } else {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawHatchArea(ctx, o) {
    const col = o.color || '#dc2626', pat = o.hatchPattern || 'diag45', x = o.x, y = o.y, w = o.w, h = o.h;
    ctx.save(); ctx.fillStyle = hexToRgba(col, 0.08); ctx.fillRect(x, y, w, h);
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.6;
    const sp = 14;
    if (pat === 'diag45' || pat === 'cross') { for (let d = -h; d < w + h; d += sp) { ctx.beginPath(); ctx.moveTo(x + d, y + h); ctx.lineTo(x + d + h, y); ctx.stroke(); } }
    if (pat === 'diag135' || pat === 'cross') { for (let d = -h; d < w + h; d += sp) { ctx.beginPath(); ctx.moveTo(x + d, y); ctx.lineTo(x + d + h, y + h); ctx.stroke(); } }
    if (pat === 'grid' || pat === 'horiz') { for (let gy = y; gy <= y + h; gy += sp) { ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke(); } }
    if (pat === 'grid' || pat === 'vert') { for (let gx = x; gx <= x + w; gx += sp) { ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); } }
    if (pat === 'dots' || pat === 'concrete') {
      for (let gx = x + 7; gx < x + w; gx += sp) {
        for (let gy = y + 7; gy < y + h; gy += sp) { ctx.beginPath(); ctx.arc(gx, gy, 1.6, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    if (pat === 'gravel') {
      for (let gx = x + 6; gx < x + w; gx += 18) {
        for (let gy = y + 6; gy < y + h; gy += 16) { ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 8, gy + 3); ctx.lineTo(gx + 3, gy + 9); ctx.closePath(); ctx.stroke(); }
      }
    }
    ctx.restore(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  }

  global.GenbaMamezuShared = {
    VERSION: '2026.12.06-pro-unique-v5',
    BRIDGE_STORAGE_KEY: 'genba_shared_mamezu_bridge_v1',
    MY_PRESETS_STORAGE_KEY: 'mamezu_studio_my_presets_v1',
    CUSTOM_TABLE_TPL_KEY: 'mamezu_studio_custom_table_tpl_v1',
    STYLE_DEFS,
    TABLE_TEMPLATES,
    PRESET_CATEGORIES: PRESET_CATEGORIES_8,
    PRESETS: UNIQUE_PRESETS_160,
    getPresetCounts: getMamezuPresetCounts,
    buildPresetObjects: buildPresetObjectsUnique,
    Renderer: { hexToRgba, getDashArrayForObject, getArrowTrimOffset, drawArrowMarker, drawStyledSegment, drawHatchArea }
  };
  global.MAMEZU_STYLE_DEFS = STYLE_DEFS;
  global.MAMEZU_TABLE_TEMPLATES = TABLE_TEMPLATES;
  global.MAMEZU_PRESETS_1000 = UNIQUE_PRESETS_160;
  global.MAMEZU_PRESETS_120 = UNIQUE_PRESETS_160;
  global.MAMEZU_PRESETS_100 = UNIQUE_PRESETS_160;
  global.getMamezuPresetCounts = getMamezuPresetCounts;
  global.buildPresetObjects1000 = buildPresetObjectsUnique;
  global.buildPresetObjects100 = buildPresetObjectsUnique;
  global.buildPresetObjects120 = buildPresetObjectsUnique;
})(typeof window !== 'undefined' ? window : globalThis);