from pathlib import Path
p=Path(__file__).resolve().parents[1]/'assets/radio/n2-source.txt'
s=p.read_text(encoding='utf-8')
s=s.replace('小さな店が変えたのは、本の数ではなく','この本屋が変えたのは、本の数ではなく')
s=s.replace('皆さんの端末で、なくても困らなさそうな通知','皆さんのスマートフォンで、なくても困らなさそうな通知')
s=s.replace('レジの前で財布を開かずに済むのは','会計の際に財布を開かずに済むのは')
s=s.replace('私がよく通る公園では','私がよく利用する公園では')
s=s.replace('자주 지나는 공원에서 낡은 벤치를','자주 이용하는 공원에서 낡은 벤치를')
s=s.replace('계산대 앞에서 지갑을 열지 않아도','계산할 때 지갑을 열지 않아도')
p.write_text(s,encoding='utf-8')
