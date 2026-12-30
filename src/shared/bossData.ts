export interface BossChatSession {
  id: string
  title: string
  group: '置顶' | '今天' | '本周'
  updatedText: string
  model: string
  userPrompt: string
  thinkingTitle: string
  thinkingBody: string
  steps: Array<{
    verb: string
    target: string
    detail: string
    output: string
  }>
  summaryMd: {
    intro: string
    findings: string[]
    tableHeaders: string[]
    tableRows: string[][]
    sql: string
    conclusion: string
  }
  followUps: string[]
  tokens: string
  duration: string
}

export const BOSS_SESSIONS: BossChatSession[] = [
  {
    id: 'boss-retention',
    title: 'Q4 核心留存漏斗异常波动归因分析',
    group: '置顶',
    updatedText: '刚刚',
    model: 'Claude Opus 4.6',
    userPrompt:
      '帮我核对一下近 14 天华东和华南大区的新客次日留存为什么在周二骤降 3.8pp，顺便拆解一下渠道归因和埋点上报延迟的影响，给出修复优先级。',
    thinkingTitle: '拆解留存骤降维度并排除埋点口径漂移',
    thinkingBody:
      '1. 先校验 dwd_user_retention_di 分区完整性，确认周二分区的客户端日志是否延迟落盘。\n2. 对比 iOS / Android / Web 三端次留，识别是否集中在特定版本号。\n3. 交叉核验广告投放渠道 ROI 与自然流量占比变化，区分获客结构变化与产品故障。',
    steps: [
      {
        verb: '读取文件',
        target: 'dwd_user_retention_di.sql',
        detail: '142 行',
        output: 'SELECT dt, region, app_version, COUNT(DISTINCT uid) AS dau, AVG(d1_retained) AS d1_rate FROM dwd_user_retention_di WHERE dt >= CURRENT_DATE - 14 GROUP BY 1, 2, 3;',
      },
      {
        verb: '处理数据',
        target: 'retention_cohort_attribution.py',
        detail: '耗时 1.4s',
        output: 'Cohort delta check complete:\n- Total D1 drop: -3.82pp (42.1% -> 38.3%)\n- Attributed to iOS v6.4.2 crash on onboarding step 2: -2.95pp (77.2%)\n- Attributed to paid channel mix shift: -0.64pp\n- Unexplained noise: -0.23pp',
      },
      {
        verb: '校验口径',
        target: 'event_onboarding_complete',
        detail: '3 项通过',
        output: 'Schema version consistent; delayed events < 0.12%; zero duplicate session_id detected.',
      },
    ],
    summaryMd: {
      intro: '已完成近 14 天分大区与分版本的留存下钻分析。周二的 **-3.82pp** 跌幅并非自然流量波动，主要由 **iOS v6.4.2 引导页第 2 步冷启动白屏** 触发（贡献 77.2% 跌幅），叠加信息流买量结构变化贡献 16.8%。',
      findings: [
        'iOS v6.4.2 在华东、华南高频机型（iPhone 14/15 系列）的引导完成率由 86.4% 骤降至 61.2%。',
        'Android 端同期次留保持在 41.9% ± 0.4pp，未受此次变更影响。',
        '埋点上报延迟率维持在 0.12% 以内，已排除数据延迟导致的假性下跌。',
      ],
      tableHeaders: ['归因维度', '基准次留', '周二次留', '变化幅度', '跌幅贡献占比'],
      tableRows: [
        ['iOS v6.4.2（新包）', '43.6%', '31.8%', '-11.8pp', '77.2%'],
        ['信息流渠道结构偏移', '39.2%', '36.9%', '-2.3pp', '16.8%'],
        ['其他自然波动', '42.0%', '41.7%', '-0.3pp', '6.0%'],
      ],
      sql: `SELECT
  dt,
  app_version,
  ROUND(AVG(onboarding_done) * 100, 2) AS onboard_pct,
  ROUND(AVG(d1_retained) * 100, 2)     AS d1_retention_pct
FROM dwd_user_retention_di
WHERE dt BETWEEN '2026-12-16' AND '2026-12-30'
  AND region IN ('华东', '华南')
GROUP BY 1, 2
ORDER BY 1 DESC, 2;`,
      conclusion: '建议 P0 优先级回滚或热修 iOS v6.4.2 引导页异步预加载逻辑，预计发布 24 小时后次留将回升至 41.5% 以上。',
    },
    followUps: [
      '按设备型号细分 iOS v6.4.2 白屏堆栈占比',
      '估算本次异常对本月 LTV 和回本周期的整体影响',
      '生成一份可直接同步给研发和业务方的复盘周报',
    ],
    tokens: '18.4k tokens',
    duration: '14s',
  },
  {
    id: 'boss-gmv',
    title: '月度 GMV 客单价与转化率双因素拆解',
    group: '今天',
    updatedText: '18m',
    model: 'Claude Opus 4.6',
    userPrompt: '拆解本月 GMV 环比 +12.4% 里，UV、下单转化率和客单价各自贡献了多少？',
    thinkingTitle: '使用对数乘法分解计算三因素贡献值',
    thinkingBody: 'GMV = UV × CVR × AOV。采用 LMDI 对数均值分解法可精确无残差拆解各因子增量。',
    steps: [
      {
        verb: '处理数据',
        target: 'lmdi_gmv_decompose.py',
        detail: '耗时 0.8s',
        output: 'UV: +4.1% | CVR: +6.8% | AOV: +1.5% -> Total GMV: +12.4%',
      },
    ],
    summaryMd: {
      intro: '通过 LMDI 无残差分解，本月 **+12.4%** 的 GMV 增长核心由 **下单转化率提升（+6.8pp 贡献）** 驱动。',
      findings: [
        '高意向搜索词落地页改版带动结算页转化率上升 1.9 个百分点。',
        '复购会员连带率提高，拉动客单价稳步上行 1.5%。',
      ],
      tableHeaders: ['核心因子', '上月基期', '本月当期', '环比变动', 'GMV 增长贡献'],
      tableRows: [
        ['活跃访客 UV', '184.2 万', '191.8 万', '+4.1%', '+33.1%'],
        ['下单转化率 CVR', '4.82%', '5.15%', '+6.8%', '+54.8%'],
        ['笔均客单价 AOV', '¥218.4', '¥221.7', '+1.5%', '+12.1%'],
      ],
      sql: `SELECT month_id, uv, orders * 1.0 / uv AS cvr, gmv / orders AS aov
FROM ads_trade_monthly_summary
WHERE month_id >= '2026-10'
ORDER BY month_id DESC;`,
      conclusion: '建议下月保持当前结算链路实验全量，并围绕复购满减阶梯做进一步 AOV 抬升。',
    },
    followUps: ['按新老客分层再拆一次转化率', '输出分品类的毛利结构对比'],
    tokens: '11.2k tokens',
    duration: '9s',
  },
  {
    id: 'boss-ab',
    title: '推荐排序 V3.2 A/B 实验显著性与 SRM 校验',
    group: '今天',
    updatedText: '1h',
    model: 'DeepSeek-R1',
    userPrompt: '检查实验 exp_rank_v32 是否存在流量分流偏差（SRM），并给出核心指标置信区间。',
    thinkingTitle: '执行卡方分流检验与 Welch t-test',
    thinkingBody: '校验实验组与对照组曝光 UV 比例 50/50，p-value = 0.482 > 0.01，无分流偏差。',
    steps: [
      {
        verb: '处理数据',
        target: 'srm_and_cuped_check.py',
        detail: '耗时 1.1s',
        output: 'SRM chi2 p-value = 0.482 (PASS)\nCTR lift = +2.34% (95% CI: [+1.18%, +3.50%], p=0.0004)',
      },
    ],
    summaryMd: {
      intro: '实验 `exp_rank_v32` 已通过 SRM 校验（$p = 0.482$），核心点击率与人均停留时长均达统计显著正向。',
      findings: [
        '经 CUPED 方差缩减后，核心 CTR 净提升 +2.34%（p = 0.0004）。',
        '护栏指标 P99 响应耗时增加 3.2ms，仍在 120ms SLA 红线之内。',
      ],
      tableHeaders: ['指标', '对照组', '实验组', '相对提升', '显著性'],
      tableRows: [
        ['首页 CTR', '6.41%', '6.56%', '+2.34%', 'p < 0.001'],
        ['人均消费深度', '8.12 条', '8.47 条', '+4.31%', 'p < 0.001'],
        ['接口 P99 耗时', '84.1 ms', '87.3 ms', '+3.80%', '达标'],
      ],
      sql: `SELECT bucket_id, COUNT(DISTINCT uid) AS users, SUM(clicks)*1.0/SUM(impressions) AS ctr
FROM dws_ab_exp_rank_v32_di
GROUP BY bucket_id;`,
      conclusion: '建议直接推全至 100% 流量，并持续观察 7 天长期留存回落情况。',
    },
    followUps: ['导出实验结论卡片发评审群', '检查低活用户分群是否存在负向'],
    tokens: '9.8k tokens',
    duration: '8s',
  },
  {
    id: 'boss-sql',
    title: 'StarRocks 物化视图查询超时优化方案',
    group: '本周',
    updatedText: '1d',
    model: 'Claude Opus 4.6',
    userPrompt: '帮我定位 ads_ops_funnel_realtime 聚合查询 P95 突破 12s 的原因。',
    thinkingTitle: '分析执行计划与分桶倾斜',
    thinkingBody: '检查 tablet 数据量分布和前导排序键匹配情况。',
    steps: [
      {
        verb: '读取文件',
        target: 'explain_costs_funnel.txt',
        detail: '88 行',
        output: 'OlapScanNode cardinality=48,200,000, predicate on channel_id not using prefix index.',
      },
    ],
    summaryMd: {
      intro: '超时主因是查询条件 `channel_id` 未命中前缀索引，叠加单个 Tablet 存在 4.6 倍数据倾斜。',
      findings: [
        '将排序键调整为 `(dt, channel_id, region)` 后扫描行数可下降 91%。',
        '分桶键改用 `(dt, user_id)` 并将桶数从 16 扩至 32，可彻底消除倾斜。',
      ],
      tableHeaders: ['优化项', '优化前', '预计优化后'],
      tableRows: [
        ['扫描行数', '4,820 万行', '410 万行'],
        ['查询 P95 耗时', '12.4 s', '0.68 s'],
      ],
      sql: `ALTER TABLE ads_ops_funnel_realtime
DISTRIBUTED BY HASH(dt, user_id) BUCKETS 32;`,
      conclusion: '建议在今晚低峰期通过新建 Rollup 异步物化视图平滑切换，业务侧零感知。',
    },
    followUps: ['生成完整 DDL 与回刷脚本', '评估扩容后的存储成本增量'],
    tokens: '14.1k tokens',
    duration: '11s',
  },
  {
    id: 'boss-budget',
    title: '2027 Q1 算力集群资源与存储成本预测',
    group: '本周',
    updatedText: '2d',
    model: 'GPT-5.2',
    userPrompt: '基于过去 6 个月 Spark 与 StarRocks 的消费增速，测算下季度预算缺口。',
    thinkingTitle: '拟合资源曲线并识别冷数据治理收益',
    thinkingBody: '过去 6 个月计算核时月均复合增速 9.4%，冷表归档可释放 28% 存储占用。',
    steps: [
      {
        verb: '处理数据',
        target: 'infra_cost_forecast.py',
        detail: '耗时 0.6s',
        output: 'Q1 baseline: +24.8% YoY; after lifecycle TTL cleanup: +11.2% YoY.',
      },
    ],
    summaryMd: {
      intro: '若不开启冷数据生命周期治理，Q1 基础设施预算将超支 **13.6%**；执行 90 天分区自动归档后可控制在预算线以内。',
      findings: [
        'Top 15 临时明细表占据了 31% 的对象存储空间，且近 60 天零访问。',
        '弹性扩缩容策略上线后，夜间空闲集群计算费用可压降 19%。',
      ],
      tableHeaders: ['成本项', '当前月均', 'Q1 预测（治理前）', 'Q1 预测（治理后）'],
      tableRows: [
        ['计算集群', '¥42.5 万', '¥53.0 万', '¥45.8 万'],
        ['对象存储', '¥18.2 万', '¥22.8 万', '¥16.9 万'],
      ],
      sql: `SELECT db_name, table_name, storage_gb, last_access_dt
FROM meta_storage_governance_df
WHERE last_access_dt < CURRENT_DATE - 60
ORDER BY storage_gb DESC LIMIT 20;`,
      conclusion: '已输出待清理无主表清单，确认后可自动发起降冷工单。',
    },
    followUps: ['导出 Top 20 冷表归属人名单'],
    tokens: '8.9k tokens',
    duration: '7s',
  },
]
