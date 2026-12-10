"""Generate the game's sound effects with the ElevenLabs sound-effects API and save them as small mp3 files.

Usage (repo root): python3 tools/make_sfx.py [name ...]      (no names = every sound that is missing)
The API key is NOT in this repository: the session's network proxy adds it. Output: client/public/assets/sfx/<name>.mp3
Edit PROMPTS to change a sound, delete its mp3 (or pass its name) and run again. The game falls back to its synthesised
sound whenever a file is missing, so a failed download never breaks anything.
"""
import json, os, subprocess, sys

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "client", "public", "assets", "sfx")

GUN = "close-miked, no music, no voice, "
# name -> (prompt, seconds)
PROMPTS = {
    # ---- guns ----
    "shot_pistol": (GUN + "single compact 9mm pistol gunshot, sharp crack with short outdoor echo", 1),
    "shot_revolver": (GUN + "loud single heavy revolver .357 gunshot, deep boom with long ringing tail", 1.5),
    "shot_smg": (GUN + "loud single submachine gun gunshot, sharp snappy crack, very short tail", 0.8),
    "shot_tactical": (GUN + "single suppressed tactical submachine gun shot, muffled pop with mechanical clack", 0.5),
    "shot_carbine": (GUN + "loud single carbine rifle gunshot, crisp crack with short echo", 1),
    "shot_rifle": (GUN + "loud single assault rifle gunshot, powerful crack with outdoor echo", 1.5),
    "shot_battle": (GUN + "single battle rifle shot, powerful punchy boom with echo", 1.2),
    "shot_shotgun": (GUN + "single pump shotgun blast, huge booming shot with a short echo", 1.5),
    "shot_pump": (GUN + "single heavy 12 gauge pump shotgun blast then the pump action racking", 2),
    "shot_drum": (GUN + "loud single automatic drum shotgun blast, punchy boom, short tail", 1.2),
    "shot_hunter": (GUN + "single big hunting rifle shot, very loud crack and long distant echo rolling over the city", 2),
    "shot_plasma": (GUN + "single sci-fi plasma rifle shot, energy zap with a deep pulse, no gunpowder", 1),
    "shot_laser": (GUN + "single retro toy laser blaster pew, bright and short", 0.5),
    "shot_launcher": (GUN + "single rocket grenade launcher firing, hollow thump and rushing whoosh", 1.5),
    "shot_flamer": (GUN + "short burst of a flamethrower, roaring gas whoosh and ignition", 1),
    "shot_acid": (GUN + "sci-fi acid spitter shot, wet bubbling spit and sizzle", 1),
    "shot_tesla": (GUN + "tesla coil gun shot, crackling electric arc zap", 1),
    "shot_grenadier": (GUN + "single grenade launcher thump with a metallic clank", 1),
    "shot_cryo": (GUN + "sci-fi freeze ray shot, icy whoosh with glassy crackle", 1),
    "shot_tempest": (GUN + "single sci-fi electric rail carbine shot, sharp lightning crack with a deep thump and a crackling electric tail", 1),
    "tempest_overcharge": ("powerful sci-fi weapon overcharge, rising electric charge-up whine then a huge thunder crack with crackling electricity, no music, no voice", 2),
    "tempest_thunder": ("single close lightning strike thunder clap, sharp crack and short rumble, no music", 1.2),
    "tempest_arc": ("short electric arc zap jumping between targets, crackling sparks, no music", 0.6),
    "tempest_shock": ("electric shockwave blast, deep boom with an expanding crackling energy ring fading out, no music", 1.5),
    "player_death": ("retro 2D online RPG character knocked out: a short pained cartoon grunt 'ugh' then a quick descending chiptune 8-bit jingle of four notes and a soft thud, no music, no words", 1.3),
    "firework": ("single firework rocket: short whistling launch then a loud crackling burst pop in the night sky with glittering sparkle tail, no music, no voice", 2),
    "confetti_pop": ("party popper confetti cannon pop with paper rustle and a short cheerful crowd 'yay', no music", 1.2),
    "fish_cast": ("fishing rod cast: a quick whoosh of the line flying out, a reel clicking and a small plop of the bobber landing in water, no music, no voice", 1.2),
    "fish_bite": ("fishing bobber suddenly pulled under water: a sharp little splash and a tug on the line, game alert sound, no music, no voice", 0.6),
    "icecream_jingle": ("cheerful ice cream truck music box jingle, short tinkly melody, about three seconds, no voice", 3.0),
    "thunder": ("distant rolling thunder over a city in heavy rain, deep long rumble, no music, no voice", 4.0),
    "skate_trick": ("skateboard trick: wooden deck pop off the ground and a clean landing clack on concrete, single short sound, no music, no voice", 0.8),
    "camera_shutter": ("modern phone camera shutter click, single crisp mechanical shutter sound, no music, no voice", 0.5),
    "fish_catch": ("fish pulled out of the sea: fast fishing reel spinning, a big splash and a happy short bright chime, no music, no voice", 1.3),
    "teleport": ("short magical teleport whoosh with a soft shimmering sparkle, game sound effect, no music, no voice", 0.8),
    "heal_chime": ("soft bright healing spell chime with rising sparkles, fantasy game sound, no music, no voice", 1),
    "tempest_ready": ("short bright electronic ready chime, two rising notes with a small electric spark, no voice", 0.7),
    "tempest_beam": ("sci-fi railgun beam, a rising electric whine and a huge piercing laser zap with a long crackling tail, no music, no voice", 1.8),
    "eclipse_slash": ("super sharp katana slash with a dark magical whoosh and a bright metallic ring, short, no music, no voice", 0.8),
    "eclipse_dash": ("lightning fast sword dash, a huge whoosh with a sharp blade cut and a dark energy swish, no music, no voice", 1),
    "eclipse_wave": ("dark crescent energy wave launched from a sword, deep magical whoosh with a glassy shimmer, no music, no voice", 1.3),
    "eclipse_show": ("epic dark magic charge-up, a swelling whoosh with whispering shimmering energy and a sword spin, building up, no music, no voice", 1.5),
    "eclipse_burst": ("huge dark eclipse explosion, deep boom with a purple energy shockwave and crackling shards fading out, no music, no voice", 2),
    "shot_nocturna": (GUN + "single huge anti-materiel sniper rifle shot with a dark gothic edge, deafening supersonic crack, a deep thump and a long haunting echo with a faint whispering rasp in the tail", 2),
    "shot_nocturna_fangs": (GUN + "single sharp pistol shot, snappy and slightly demonic, with a tiny glassy ring, very short", 0.6),
    "nocturna_silent": ("a very quiet suppressed rifle shot, a soft muffled thud with a thin air hiss, close, no music, no voice", 0.7),
    "nocturna_pistols": ("two pistols being drawn quickly from holsters and cocked at the same time, metallic slides racking with a faint dark whisper, no music, no voice", 1),
    "nocturna_silencer": ("a metal suppressor being screwed onto a rifle barrel with a smooth twisting metallic click, close and dry, no music, no voice", 0.9),
    "nocturna_prone": ("a soldier dropping to the ground with a rifle, cloth rustle and a dull thud then a bolt click, close, no music, no voice", 1),
    "nocturna_bite": ("vampiric blood magic charging, a wet pulsing heartbeat, a dark whispering swell and a sharp fang snap, no music, no voice", 1.3),
    "nocturna_bitehit": ("a blood bullet hitting its target with a wet impact and a rush of liquid flowing back with a soft heartbeat thump, no music, no voice", 1),
    "nocturna_heartbeat": ("a slow deep muffled heartbeat, two thumps, with a faint ghostly breath, no music, no voice", 1.2),
    "nocturna_wake": ("a cursed weapon waking up, a deep inhale, a heartbeat, a rattling of bats wings and a low dark growl swelling then fading, no music, no voice", 2),
    "reload_gun": ("pistol magazine being ejected and a new one slapped in, then slide racked, close and dry, no music", 1.5),
    "reload_heavy": ("shotgun reload, shells pushed into the tube one by one and the pump racked, close and dry", 2.5),
    "dry_fire": ("single dry click of an empty gun trigger, small and metallic", 0.5),
    "explosion": ("big explosion in a city street, deep boom, debris and a rumbling tail", 2.5),
    # ---- melee ----
    "melee_fist": ("fast punch whoosh and a dull impact, close, no music", 0.5),
    "melee_blade": ("fast knife or sword slash whoosh with a metallic shing", 0.6),
    "melee_blunt": ("heavy baseball bat or pan swing whoosh, no music", 0.6),
    "hit_body": ("a loud punch landing on a person, solid meaty thud impact", 0.6),
    # ---- cars ----
    "car_door": ("car door being opened and slammed shut, close, no music", 1),
    "car_crash": ("car crash into a wall, crunching metal, shattering glass and a tail of debris", 2),
    "car_horn": ("a short car horn honk, two quick beeps", 1),
    "car_skid": ("car tyres screeching in a hard turn on asphalt", 1.5),
    "car_start": ("car engine starting up with a starter motor and settling into idle, close", 2),
    "engine_idle": ("car engine idling, steady low rumble, seamless loop, no music, no voice", 3),
    "engine_rev": ("car engine at high revs, steady aggressive roar, seamless loop, no music, no voice", 3),
    "engine_bike": ("motorcycle engine at medium revs, steady buzzing roar, seamless loop, no music", 3),
    "engine_truck": ("big diesel truck engine, steady low rumbling idle with rattle, seamless loop, no music", 3),
    "siren": ("police siren wailing in the distance in a city, no music", 4),
    # ---- city ----
    "cash": ("cash register ka-ching coin reward jingle, short", 1),
    "level_up": ("short bright video game level up fanfare, uplifting, 4 notes", 1.5),
    "footstep_run": ("a few running footsteps on concrete pavement", 1.5),
}

# ---- voices (text to speech, Spanish): name -> (voice id, text). Dispatcher = Sarah, officer = Adam, city announcer = Daniel
DISPATCH, OFFICER, ANNOUNCER = "EXAVITQu4vr4xnSDxMaL", "pNInz6obpgDQGcFmaJgB", "onwK4e9ZLuTAKqWW03F9"
VOICES = {
    "voice_wanted_1": (DISPATCH, "Central a todas las unidades: sospechoso violento en la zona. Procedan con cautela."),
    "voice_wanted_2": (DISPATCH, "Atención, unidades cercanas: el sospechoso sigue armado. Solicito refuerzos."),
    "voice_wanted_3": (DISPATCH, "Código rojo. Sospechoso peligroso. Todas las unidades, a su posición."),
    "voice_wanted_4": (DISPATCH, "Máxima alerta. Se autoriza el uso de la fuerza. Cierren las calles."),
    "voice_wanted_5": (DISPATCH, "Emergencia total. Todas las unidades: detengan al sospechoso a cualquier precio."),
    "voice_wanted_clear": (DISPATCH, "Central: hemos perdido al sospechoso. Cancelen la búsqueda."),
    "voice_cop_1": (OFFICER, "¡Alto! ¡Policía!"),
    "voice_cop_2": (OFFICER, "¡Quieto ahí! ¡Manos arriba!"),
    "voice_cop_3": (OFFICER, "¡No te muevas!"),
    "voice_cop_4": (OFFICER, "¡Deténgase ahora mismo!"),
    "voice_race_open": (ANNOUNCER, "Atención, ciudadanos. Carrera callejera abierta en el punto de salida. Inscripción, cien dólares."),
    "voice_race_win": (ANNOUNCER, "Tenemos ganador en la carrera callejera. Enhorabuena, piloto."),
    "voice_raid": (ANNOUNCER, "Alerta en la ciudad. Una banda armada ha asaltado la zona de combate."),
}


def tidy(path):
    """trim leading/trailing silence and peak-normalise to -1 dB; False if the clip is essentially silent"""
    probe = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    peak = [float(l.split("max_volume:")[1].split()[0]) for l in probe.splitlines() if "max_volume:" in l]
    if not peak or peak[0] < -35:
        return False
    tmp = path + ".tmp.mp3"
    gain = -1 - peak[0]
    trim = "silenceremove=start_periods=1:start_threshold=-50dB"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-af", f"{trim},areverse,{trim},areverse,volume={gain}dB", "-ar", "44100", "-b:a", "96k", tmp], check=True)
    os.replace(tmp, path)
    return True


def make(name):
    path = os.path.join(OUT, name + ".mp3")
    if name in VOICES:
        vid, text = VOICES[name]
        body = json.dumps({"text": text, "model_id": "eleven_multilingual_v2", "voice_settings": {"stability": 0.5, "similarity_boost": 0.8}}, ensure_ascii=False)
        url = f"https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_64"
    else:
        text, secs = PROMPTS[name]
        body = json.dumps({"text": text, "duration_seconds": secs, "prompt_influence": 0.6})
        url = "https://api.elevenlabs.io/v1/sound-generation"
    r = subprocess.run(["curl", "-s", "-o", path, "-w", "%{http_code} %{content_type}", "-X", "POST", url,
                        "-H", "Content-Type: application/json", "--data-binary", body], capture_output=True, text=True)
    ok = r.stdout.startswith("200") and "audio" in r.stdout
    if ok:
        ok = tidy(path)
    if not ok and os.path.exists(path):
        os.remove(path)
    print(("ok   " if ok else "FAIL ") + name + "  " + r.stdout.strip(), os.path.getsize(path) if ok else "")
    return ok


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    names = sys.argv[1:] or [n for n in [*PROMPTS, *VOICES] if not os.path.exists(os.path.join(OUT, n + ".mp3"))]
    bad = [n for n in names if not make(n)]
    print("done", len(names) - len(bad), "of", len(names))
    sys.exit(1 if bad else 0)
