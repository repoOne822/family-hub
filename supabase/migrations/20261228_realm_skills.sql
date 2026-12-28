-- Realm of Forces, beyond the Seal (Dec 28, 2026): names for the 18 new skills in the parents' learning pages.
-- Their problems take two to four steps on paper, so the "slow" mark starts at 150 s for them instead of 45 s.
insert into public.skill_catalog (app, skill, label, label_zh, area, sort) values
  ('quest', 'x:graph', 'Motion graphs (harder)', '运动图像（进阶）', 'Motion', 31),
  ('quest', 'x:legs', 'Journeys in parts (harder)', '分段行程（进阶）', 'Motion', 32),
  ('quest', 'x:chase', 'Two movers (harder)', '相遇与追及（进阶）', 'Motion', 33),
  ('quest', 'x:acc', 'Speeding up and braking (harder)', '加速与刹车（进阶）', 'Motion', 34),
  ('quest', 'x:fbd', 'Balanced forces (harder)', '受力平衡（进阶）', 'Forces', 35),
  ('quest', 'x:fric', 'Friction and net force (harder)', '摩擦力与合力（进阶）', 'Forces', 36),
  ('quest', 'x:weigh', 'Weight on many worlds (harder)', '不同星球上的重力（进阶）', 'Forces', 37),
  ('quest', 'x:fma', 'F = m × a in stages (harder)', '分步 F = m × a（进阶）', 'Forces', 38),
  ('quest', 'x:units', 'Units that hide (harder)', '隐藏的单位（进阶）', 'Inquiry & measurement', 39),
  ('quest', 'x:rates', 'Rates and scale (harder)', '比率与比例尺（进阶）', 'Inquiry & measurement', 40),
  ('quest', 'x:data', 'Fair tests and data (harder)', '公平实验与数据（进阶）', 'Inquiry & measurement', 41),
  ('quest', 'x:work', 'Work in stages (harder)', '分段做功（进阶）', 'Energy', 42),
  ('quest', 'x:cons', 'Energy trades (harder)', '能量守恒（进阶）', 'Energy', 43),
  ('quest', 'x:loss', 'Where the energy went (harder)', '能量去哪了（进阶）', 'Energy', 44),
  ('quest', 'x:wgraph', 'Reading wave graphs (harder)', '读波形图（进阶）', 'Waves', 45),
  ('quest', 'x:wchain', 'Wave chains (harder)', '波的连环题（进阶）', 'Waves', 46),
  ('quest', 'x:echo', 'Echoes and arrivals (harder)', '回声与到达时间（进阶）', 'Waves', 47),
  ('quest', 'x:mix', 'Grand problems (harder)', '综合大题（进阶）', 'Everything at once', 48)
on conflict do nothing;

do $$
declare f text := pg_get_functiondef('public.learn_core(date)'::regprocedure);
        a text := 'when m.app = ''quest'' then 45';
begin
  if position('x:%' in f) > 0 then return; end if; -- already done
  if (length(f) - length(replace(f, a, ''))) / length(a) <> 1 then raise exception 'learn_core has changed: check it by hand'; end if;
  execute replace(f, a, 'when m.app = ''quest'' and m.skill like ''x:%'' then 150 ' || a);
end $$;
