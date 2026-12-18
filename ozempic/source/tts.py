import certifi; certifi.where=lambda: '/root/.ccr/ca-bundle.crt'
import asyncio, edge_tts, json, subprocess
V='en-IN-PrabhatNeural'
L=["This tiny pen made millions of people lose weight.",
"Here's how Ozempic works, like you're five.",
"When you eat, your tummy sends a little messenger to your brain.",
"It says: I'm full! You can stop eating.",
"But your body's own messenger is gone in a few minutes.",
"Ozempic is a copy of that messenger, and it lasts a whole week.",
"So your brain feels full for longer, and your tummy empties slowly.",
"It also helps clean sugar out of your blood. That's why it was first made for diabetes.",
"So people eat less, and the weight comes off.",
"But it can make you feel sick. Nausea, and tummy trouble.",
"And if you stop, most of the weight can come back.",
"In India, cheaper copies went on sale in 2026.",
"It's a medicine, not a shortcut. Only take it with a doctor."]
async def one(i,t):
    c=edge_tts.Communicate(t,V,rate='+4%',pitch='+2Hz')
    with open(f'audio/l{i+1:02d}.mp3','wb') as f:
        async for ch in c.stream():
            if ch['type']=='audio': f.write(ch['data'])
async def main():
    for i,t in enumerate(L): await one(i,t)
asyncio.run(main())
d=[]
for i in range(len(L)):
    o=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'audio/l{i+1:02d}.mp3'],capture_output=True,text=True).stdout
    d.append(float(o))
json.dump(d,open('audio/durs.json','w')); print([round(x,2) for x in d], round(sum(d),1))
