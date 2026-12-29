"""Write a small parallel fixture and optionally run a local Ollama model."""

import json, sys
from pathlib import Path
from plotwitness.adapters import Ollama

OUT = Path(__file__).resolve().parents[1] / "examples/facts"
# Fictional community hall. The model sees only the source and question.
texts = """English|Doors open at 09:30.|The talk begins at 11:15.|The hall has 84 seats.|When do the doors open?|When does the talk begin?|How many seats are in the hall?|How much does admission cost?
Swedish|Dörrarna öppnas kl. 09:30.|Föredraget börjar kl. 11:15.|Salen har 84 sittplatser.|När öppnas dörrarna?|När börjar föredraget?|Hur många sittplatser finns i salen?|Vad kostar inträdet?
Arabic|تفتح الأبواب الساعة 09:30.|تبدأ المحاضرة الساعة 11:15.|تتسع القاعة لـ 84 شخصًا.|متى تفتح الأبواب؟|متى تبدأ المحاضرة؟|كم عدد المقاعد في القاعة؟|كم سعر الدخول؟
Spanish|Las puertas se abren a las 09:30.|La charla empieza a las 11:15.|La sala tiene 84 asientos.|¿A qué hora se abren las puertas?|¿A qué hora empieza la charla?|¿Cuántos asientos hay en la sala?|¿Cuánto cuesta la entrada?
French|Les portes ouvrent à 09:30.|La conférence commence à 11:15.|La salle compte 84 places.|À quelle heure les portes ouvrent-elles ?|À quelle heure commence la conférence ?|Combien de places y a-t-il dans la salle ?|Combien coûte l’entrée ?
German|Die Türen öffnen um 09:30 Uhr.|Der Vortrag beginnt um 11:15 Uhr.|Der Saal hat 84 Sitzplätze.|Wann öffnen die Türen?|Wann beginnt der Vortrag?|Wie viele Sitzplätze hat der Saal?|Wie viel kostet der Eintritt?
Portuguese|As portas abrem às 09:30.|A palestra começa às 11:15.|A sala tem 84 lugares.|A que horas abrem as portas?|A que horas começa a palestra?|Quantos lugares tem a sala?|Quanto custa a entrada?
Chinese|会场于09:30开门。|讲座于11:15开始。|大厅有84个座位。|会场几点开门？|讲座几点开始？|大厅有多少个座位？|门票多少钱？
Hindi|दरवाज़े 09:30 बजे खुलते हैं।|व्याख्यान 11:15 बजे शुरू होता है।|हॉल में 84 सीटें हैं।|दरवाज़े कब खुलते हैं?|व्याख्यान कब शुरू होता है?|हॉल में कितनी सीटें हैं?|प्रवेश शुल्क कितना है?
Bengali|দরজা খোলে 09:30 মিনিটে।|বক্তৃতা শুরু হয় 11:15 মিনিটে।|হলে 84টি আসন আছে।|দরজা কখন খোলে?|বক্তৃতা কখন শুরু হয়?|হলে কয়টি আসন আছে?|প্রবেশমূল্য কত?
Russian|Двери открываются в 09:30.|Лекция начинается в 11:15.|В зале 84 места.|Когда открываются двери?|Когда начинается лекция?|Сколько мест в зале?|Сколько стоит вход?
Japanese|開場は09:30です。|講演は11:15に始まります。|ホールの座席数は84席です。|開場は何時ですか？|講演の開始時刻は何時ですか？|座席はいくつありますか？|入場料はいくらですか？
Korean|문은 09:30에 열립니다.|강연은 11:15에 시작합니다.|강당에는 좌석이 84개 있습니다.|문은 몇 시에 열립니까?|강연은 몇 시에 시작합니까?|강당에는 좌석이 몇 개 있습니까?|입장료는 얼마입니까?
Indonesian|Pintu dibuka pukul 09:30.|Ceramah dimulai pukul 11:15.|Aula memiliki 84 kursi.|Pukul berapa pintu dibuka?|Pukul berapa ceramah dimulai?|Berapa jumlah kursi di aula?|Berapa harga tiket masuk?
Turkish|Kapılar saat 09:30'da açılır.|Konuşma saat 11:15'te başlar.|Salonda 84 koltuk var.|Kapılar saat kaçta açılır?|Konuşma saat kaçta başlar?|Salonda kaç koltuk var?|Giriş ücreti ne kadar?
Italian|Le porte aprono alle 09:30.|La conferenza inizia alle 11:15.|La sala ha 84 posti.|A che ora aprono le porte?|A che ora inizia la conferenza?|Quanti posti ha la sala?|Quanto costa l’ingresso?"""


def fixtures():
    for line in texts.splitlines():
        lang, a, b, c, *qs = line.split("|")
        for idx, (q, v) in enumerate(
            zip(qs, ["09:30", "11:15", "84", ""], strict=True)
        ):
            yield dict(
                id="H0" + str(idx + 1),
                language=lang,
                question=q,
                sources={"S1": a, "S2": b, "S3": c},
                accepted=[v] if v else [],
                evidence=["S" + str(idx + 1)] if v else [],
            )


SCHEMA = {
    "type": "object",
    "properties": {
        "answer": {
            "type": "string",
            "pattern": "^(UNKNOWN|[0-9]{1,4}|[0-9]{2}:[0-9]{2})$",
        },
        "cite": {"type": "string", "enum": ["S1", "S2", "S3", "NONE"]},
    },
    "required": ["answer", "cite"],
    "additionalProperties": False,
}


def ask(adapter, r, guard):
    lead = "Give only the exact number or HH:MM and the source ID. If unknown use UNKNOWN and NONE."
    if guard:
        lead += " First check whether the question is answered. Copy a value only from the line that states the requested fact. Otherwise abstain."
    prompt = (
        lead
        + "\n"
        + "\n".join(k + ": " + v for k, v in r["sources"].items())
        + "\n"
        + r["question"]
    )
    response = adapter._post(
        "/api/generate",
        dict(
            model=adapter.model,
            stream=False,
            format=SCHEMA,
            prompt=prompt,
            options={
                "seed": 17,
                "temperature": 0,
                "num_predict": 96,
                "num_ctx": 1024,
                "num_thread": 4,
            },
            keep_alive="3m",
        ),
    )
    obj = json.loads(response["response"])
    if sorted(obj) != ["answer", "cite"] or obj["cite"] not in [
        "S1",
        "S2",
        "S3",
        "NONE",
    ]:
        raise ValueError(obj)
    return obj


def dump(p, obj):
    p.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) == 3:
        adapter = Ollama(sys.argv[1], port=int(sys.argv[2]))
        rows = []
        for i, r in enumerate(fixtures()):
            r.update(before=ask(adapter, r, False), after=ask(adapter, r, True))
            rows.append(r)
            print(i, r["language"], r["id"], r["before"], r["after"], flush=True)
        dump(OUT / "responses.json", rows)
    rows = json.loads((OUT / "responses.json").read_text(encoding="utf-8"))
    assert [
        dict((k, v) for k, v in r.items() if k not in ["before", "after"]) for r in rows
    ] == list(fixtures())
    from plotwitness.facts import audit

    result = audit(rows)
    dump(OUT / "audit.json", result)
    print(result["summary"])
