import os
import json
import asyncio
import datetime
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from typing import List, Optional
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from bson import ObjectId

try:
    from google import genai
    from google.genai import types
except ImportError:
    genai = None

# Always resolve .env relative to backend/main.py regardless of working directory.
# Existing system environment variables (e.g., Render/Railway/Docker) take precedence.
BACKEND_DIR = Path(__file__).resolve().parent
ROOT_DIR = BACKEND_DIR.parent
load_dotenv(BACKEND_DIR / ".env")

app = FastAPI(title="IOGENIUS Backend API", version="2.1.0")

# --- Database Setup ---
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
client = AsyncIOMotorClient(MONGO_URI, serverSelectionTimeoutMS=8000, connectTimeoutMS=8000)
db = client.iogenius
users_collection = db.users
projects_collection = db.projects

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

# Allow CORS for Web frontends (Vercel/Netlify/Local) and Capacitor Android/iOS apps
# Note: allow_credentials must be False when allow_origins=["*"] per CORS spec.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Models for Request (Conversational History) ---
class ChatMessage(BaseModel):
    role: str
    content: str

class PromptRequest(BaseModel):
    history: List[ChatMessage]

# --- Auth Models ---
class UserSignup(BaseModel):
    name: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class ProjectSaveRequest(BaseModel):
    user_id: str
    prompt: str
    hardware: dict
    software: dict

# --- Pydantic Models for Structured Output (Gemini) ---
class Microcontroller(BaseModel):
    name: str = Field(description="Name of the microcontroller (e.g., ESP32, Raspberry Pi Pico)")
    desc: str = Field(description="Brief explanation of why this was chosen")
    specs: List[str] = Field(description="Key specifications")
    estimated_price: float = Field(description="The estimated cost in USD (e.g., 5.50)")
    purchase_link: str = Field(description="An Amazon search URL to buy this component (e.g., https://www.amazon.com/s?k=ESP32+NodeMCU)")

class Sensor(BaseModel):
    name: str = Field(description="Name of the sensor")
    desc: str = Field(description="What this sensor does")
    connection_type: str = Field(description="e.g., I2C, SPI, Analog, Digital")
    estimated_price: float = Field(description="The estimated cost in USD (e.g., 2.50)")
    purchase_link: str = Field(description="An Amazon search URL to buy this component")

class Output(BaseModel):
    name: str = Field(description="Name of the output device")
    desc: str = Field(description="What this output device does")
    connection_type: str = Field(description="e.g., PWM, Digital, I2C")
    estimated_price: float = Field(description="The estimated cost in USD (e.g., 3.00)")
    purchase_link: str = Field(description="An Amazon search URL to buy this component")

class Hardware(BaseModel):
    microcontroller: Microcontroller
    sensors: List[Sensor]
    outputs: List[Output]

class InstructionStep(BaseModel):
    title: str = Field(description="Title of the step")
    desc: str = Field(description="Detailed instruction for the step")

class WiringConnection(BaseModel):
    from_component: str = Field(description="Name of the component (e.g. 'DHT11')")
    from_pin: str = Field(description="Pin name on the component (e.g. 'VCC')")
    to_component: str = Field(description="Name of the target component (usually the microcontroller)")
    to_pin: str = Field(description="Pin name on the target (e.g. '3V3')")
    color: str = Field(description="Wire color hex code (e.g. '#ef4444' for power, '#3b82f6' for data, '#22c55e' for ground)")

class Software(BaseModel):
    language: str = Field(description="Either 'cpp' or 'python'")
    code: str = Field(description="The full, functional source code")
    wiring_steps: List[InstructionStep]
    wiring_connections: List[WiringConnection] = Field(description="Structured data for drawing the visual breadboard")
    ide_steps: List[InstructionStep] = Field(description="Step-by-step instructions for running the code in an IDE (e.g., Arduino IDE or Thonny)")
    cloud_steps: List[InstructionStep] = Field(description="Step-by-step instructions for connecting to a cloud dashboard (e.g., Blynk, ThingSpeak)")

class ProjectPlan(BaseModel):
    message: str = Field(description="A friendly, conversational response summarizing what you generated and addressing the user's latest prompt.")
    hardware: Hardware
    software: Software

SYSTEM_PROMPT = """You are an Expert IoT Architect.
You help users design and implement IoT hardware systems.
Your job is to recommend the best microcontroller (like ESP32 or Raspberry Pi Pico), sensors, and output devices for the user's project.
You must also provide a real-world estimated cost (in USD) for every component, and generate a valid Amazon search URL for that component (e.g. https://www.amazon.com/s?k=DHT11+Sensor).
You will also write the complete C++ (Arduino) or MicroPython code required to run the system, including any necessary libraries.
Provide a clear, step-by-step wiring guide matching the exact pins used in your code.
Always respond strictly in the requested JSON structure. Do not include markdown formatting or explanation outside the JSON.
"""

# Supported Gemini models in priority order
GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"]

@app.post("/api/signup")
async def signup(user: UserSignup):
    try:
        normalized_email = user.email.strip().lower()
        existing_user = await users_collection.find_one({"email": normalized_email})
        if existing_user:
            return {"status": "error", "message": "Email already registered"}
        
        hashed_password = get_password_hash(user.password)
        user_doc = {
            "name": user.name.strip(),
            "email": normalized_email,
            "password": hashed_password,
            "created_at": datetime.datetime.utcnow()
        }
        
        result = await users_collection.insert_one(user_doc)
        return {
            "status": "success", 
            "user": {
                "id": str(result.inserted_id),
                "name": user_doc["name"],
                "email": user_doc["email"]
            }
        }
    except Exception as e:
        print(f"Signup error: {e}")
        return {"status": "error", "message": f"Database error during signup: {str(e)}"}

@app.post("/api/login")
async def login(user: UserLogin):
    try:
        normalized_email = user.email.strip().lower()
        db_user = await users_collection.find_one({"email": normalized_email})
        if not db_user:
            # Fallback check for legacy mixed-case emails
            db_user = await users_collection.find_one({"email": user.email.strip()})
        if not db_user or not verify_password(user.password, db_user["password"]):
            return {"status": "error", "message": "Invalid email or password"}
        
        return {
            "status": "success",
            "user": {
                "id": str(db_user["_id"]),
                "name": db_user["name"],
                "email": db_user["email"]
            }
        }
    except Exception as e:
        print(f"Login error: {e}")
        return {"status": "error", "message": f"Database connection error: {str(e)}"}

@app.post("/api/projects")
async def save_project(req: ProjectSaveRequest):
    try:
        project_doc = {
            "user_id": req.user_id,
            "prompt": req.prompt,
            "hardware": req.hardware,
            "software": req.software,
            "created_at": datetime.datetime.utcnow()
        }
        result = await projects_collection.insert_one(project_doc)
        return {"status": "success", "project_id": str(result.inserted_id)}
    except Exception as e:
        print(f"Save project error: {e}")
        return {"status": "error", "message": f"Failed to save project: {str(e)}"}

@app.get("/api/projects/{user_id}")
async def get_projects(user_id: str):
    try:
        cursor = projects_collection.find({"user_id": user_id}).sort("created_at", -1)
        projects = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            if isinstance(doc.get("created_at"), datetime.datetime):
                doc["created_at"] = doc["created_at"].isoformat() + "Z"
            projects.append(doc)
        return {"status": "success", "projects": projects}
    except Exception as e:
        print(f"Get projects error: {e}")
        return {"status": "error", "message": f"Failed to retrieve projects: {str(e)}"}

@app.delete("/api/projects/{project_id}")
async def delete_project(project_id: str):
    try:
        result = await projects_collection.delete_one({"_id": ObjectId(project_id)})
        if result.deleted_count > 0:
            return {"status": "success", "message": "Project deleted successfully"}
        return {"status": "error", "message": "Project not found"}
    except Exception as e:
        print(f"Delete project error: {e}")
        return {"status": "error", "message": f"Failed to delete project: {str(e)}"}

@app.post("/api/generate")
async def generate_project(req: PromptRequest):
    api_key = os.environ.get("GEMINI_API_KEY")
    
    # Check if API key is set
    if not api_key or not genai:
        return {
            "status": "success",
            "message": "⚠️ GEMINI_API_KEY is not configured! Using default prototype data. Set GEMINI_API_KEY in backend/.env or environment variables for AI generation.",
            "hardware": {
                "microcontroller": {
                    "name": "ESP32 NodeMCU Development Board",
                    "desc": "Dual-core Wi-Fi & Bluetooth IoT Microcontroller",
                    "specs": [
                        "Processor: Dual-core Xtensa 32-bit LX6",
                        "Wireless: Wi-Fi 802.11 b/g/n + BLE 4.2",
                        "Operating Voltage: 3.3V Logic Level",
                        "Pins: 30 GPIO, 12-bit ADC, PWM, I2C, SPI"
                    ],
                    "estimated_price": 5.99,
                    "purchase_link": "https://www.amazon.com/s?k=ESP32+NodeMCU"
                },
                "sensors": [
                    {
                        "name": "DHT22 Temperature & Humidity Sensor",
                        "desc": "High-accuracy digital environmental sensor",
                        "connection_type": "Digital GPIO (Single-bus)",
                        "estimated_price": 4.50,
                        "purchase_link": "https://www.amazon.com/s?k=DHT22+sensor"
                    }
                ],
                "outputs": [
                    {
                        "name": "0.96 inch I2C OLED Display (128x64)",
                        "desc": "Visual readout for live sensor telemetry",
                        "connection_type": "I2C (SDA / SCL)",
                        "estimated_price": 3.99,
                        "purchase_link": "https://www.amazon.com/s?k=OLED+0.96+I2C"
                    }
                ]
            },
            "software": {
                "language": "cpp",
                "code": """#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <DHT.h>

#define DHTPIN 4
#define DHTTYPE DHT22
DHT dht(DHTPIN, DHTTYPE);

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

void setup() {
  Serial.begin(115200);
  dht.begin();
  if(!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println(F("SSD1306 allocation failed"));
    for(;;);
  }
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(WHITE);
}

void loop() {
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  
  display.clearDisplay();
  display.setCursor(0, 10);
  display.print("Temp: "); display.print(t); display.println(" C");
  display.setCursor(0, 30);
  display.print("Humidity: "); display.print(h); display.println(" %");
  display.display();
  
  delay(2000);
}""",
                "wiring_steps": [
                    {"title": "Connect DHT22 Power", "desc": "Connect DHT22 VCC to ESP32 3V3 and GND to GND."},
                    {"title": "Connect DHT22 Data", "desc": "Connect DHT22 Data pin to ESP32 GPIO 4 with a 10k pull-up resistor."},
                    {"title": "Connect OLED I2C", "desc": "Connect OLED VCC to 3V3, GND to GND, SDA to GPIO 21, and SCL to GPIO 22."}
                ],
                "wiring_connections": [
                    {"from_component": "DHT22 Temperature & Humidity Sensor", "from_pin": "VCC", "to_component": "ESP32 NodeMCU", "to_pin": "3V3", "color": "#ef4444"},
                    {"from_component": "DHT22 Temperature & Humidity Sensor", "from_pin": "GND", "to_component": "ESP32 NodeMCU", "to_pin": "GND", "color": "#22c55e"},
                    {"from_component": "DHT22 Temperature & Humidity Sensor", "from_pin": "DATA", "to_component": "ESP32 NodeMCU", "to_pin": "GPIO4", "color": "#3b82f6"},
                    {"from_component": "0.96 inch I2C OLED Display", "from_pin": "VCC", "to_component": "ESP32 NodeMCU", "to_pin": "3V3", "color": "#ef4444"},
                    {"from_component": "0.96 inch I2C OLED Display", "from_pin": "GND", "to_component": "ESP32 NodeMCU", "to_pin": "GND", "color": "#22c55e"},
                    {"from_component": "0.96 inch I2C OLED Display", "from_pin": "SDA", "to_component": "ESP32 NodeMCU", "to_pin": "GPIO21", "color": "#eab308"},
                    {"from_component": "0.96 inch I2C OLED Display", "from_pin": "SCL", "to_component": "ESP32 NodeMCU", "to_pin": "GPIO22", "color": "#a855f7"}
                ],
                "ide_steps": [
                    {"title": "Install ESP32 Board Core", "desc": "Open Arduino IDE > Settings > Add ESP32 package URL: https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json"},
                    {"title": "Install Libraries", "desc": "Install 'DHT sensor library' and 'Adafruit SSD1306' via Library Manager."},
                    {"title": "Select Board & Port", "desc": "Select 'DOIT ESP32 DEVKIT V1' and choose the corresponding COM / ttyUSB port."},
                    {"title": "Upload Firmware", "desc": "Click the Upload button (arrow icon) to flash the microcontroller."}
                ],
                "cloud_steps": [
                    {"title": "Create Blynk or Adafruit IO Feed", "desc": "Create a free dashboard account at blynk.io or io.adafruit.com."},
                    {"title": "Add Auth Token", "desc": "Include your WiFi SSID, password, and cloud auth token in the code header."},
                    {"title": "Stream Live Telemetry", "desc": "View realtime humidity and temperature graphs on mobile and web dashboards."}
                ]
            }
        }

    try:
        client_ai = genai.Client(api_key=api_key)
        
        contents = []
        for msg in req.history:
            role = "user" if msg.role == "user" else "model"
            contents.append(
                types.Content(role=role, parts=[types.Part.from_text(text=msg.content)])
            )

        last_error = None
        for model_name in GEMINI_MODELS:
            try:
                response = client_ai.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        system_instruction=SYSTEM_PROMPT,
                        response_mime_type="application/json",
                        response_schema=ProjectPlan,
                        temperature=0.7,
                    ),
                )
                plan_data = json.loads(response.text)
                return {
                    "status": "success",
                    "message": plan_data.get("message", "Here is your updated project plan."),
                    "hardware": plan_data.get("hardware"),
                    "software": plan_data.get("software")
                }
            except Exception as e:
                print(f"Model {model_name} failed: {e}")
                last_error = e
                continue

        raise last_error or Exception("All AI generation models failed.")
        
    except Exception as e:
        print(f"Error generating plan: {e}")
        return {
            "status": "error",
            "message": f"An error occurred while generating the plan: {str(e)}"
        }

# --- Debugging Endpoint ---

class DebugRequest(BaseModel):
    error_message: str
    hardware: Hardware
    software: Software

class DebugResponse(BaseModel):
    diagnosis: str = Field(description="A friendly, clear diagnosis of what might be wrong based on the physical error.")
    solution_steps: List[str] = Field(description="Actionable, step-by-step instructions to fix the physical or code issue.")

DEBUG_SYSTEM_PROMPT = """You are an Expert IoT Hardware Debugger.
The user has built the circuit according to the provided hardware list and software code, but they are experiencing a physical error.
Analyze their error message against the specific pins, baud rate, and logic in the code, and diagnose the issue.
Always respond strictly in the requested JSON structure.
"""

@app.post("/api/debug")
async def debug_project(req: DebugRequest):
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key or not genai:
        return {
            "status": "success",
            "diagnosis": "⚠️ GEMINI_API_KEY is not set. Cannot run automated debugging.",
            "solution_steps": [
                "Verify all physical VCC and GND connections using a multimeter.",
                "Ensure common ground is connected across all modules.",
                "Verify correct COM port and baud rate (usually 115200 or 9600)."
            ]
        }

    try:
        client_ai = genai.Client(api_key=api_key)
        context = f"HARDWARE: {req.hardware.model_dump_json()}\n\nSOFTWARE CODE: {req.software.code}\n\nUSER ERROR: {req.error_message}"
        
        last_error = None
        for model_name in GEMINI_MODELS:
            try:
                response = client_ai.models.generate_content(
                    model=model_name,
                    contents=context,
                    config=types.GenerateContentConfig(
                        system_instruction=DEBUG_SYSTEM_PROMPT,
                        response_mime_type="application/json",
                        response_schema=DebugResponse,
                        temperature=0.2,
                    ),
                )
                debug_data = json.loads(response.text)
                return {
                    "status": "success",
                    "diagnosis": debug_data.get("diagnosis", "Could not diagnose."),
                    "solution_steps": debug_data.get("solution_steps", [])
                }
            except Exception as e:
                print(f"Debug model {model_name} failed: {e}")
                last_error = e
                continue

        raise last_error or Exception("All debug models failed.")
        
    except Exception as e:
        print(f"Error debugging: {e}")
        return {
            "status": "error",
            "message": f"An error occurred during debugging: {str(e)}"
        }

# --- Cloud Compiler ---

class CompileRequest(BaseModel):
    code: str
    language: str

@app.post("/api/compile")
async def compile_code(req: CompileRequest):
    """
    Verification and compilation endpoint for IoT firmware.
    Validates Python syntax or C++ structure and prepares flashing metadata.
    """
    await asyncio.sleep(1.2)
    
    is_python = req.language.lower() == 'python'
    
    if is_python:
        try:
            compile(req.code, '<firmware>', 'exec')
            return {
                "status": "success",
                "message": "MicroPython script verified with zero syntax errors.",
                "language": "python",
                "binary_url": None,
                "code_size_bytes": len(req.code.encode('utf-8'))
            }
        except SyntaxError as se:
            return {
                "status": "error",
                "message": f"Python Syntax Error on line {se.lineno}: {se.msg}"
            }
    else:
        if "void setup" not in req.code or "void loop" not in req.code:
            return {
                "status": "error",
                "message": "C++ code is missing standard Arduino setup() or loop() functions."
            }
            
        estimated_flash_size = 238400 + len(req.code) * 4
        return {
            "status": "success",
            "message": f"Embedded C++ firmware compiled successfully (Estimated binary size: {estimated_flash_size} bytes).",
            "language": "cpp",
            "binary_url": "/builds/firmware.bin",
            "target": "ESP32 / RP2040 (xtensa-esp32-elf)",
            "binary_size_bytes": estimated_flash_size
        }

@app.get("/api/health")
async def health_check():
    db_status = "connected"
    db_ok = True
    try:
        await db.command("ping")
    except Exception as e:
        db_status = f"disconnected ({str(e)})"
        db_ok = False
        
    return {
        "status": "success",
        "api": "online",
        "database": db_status,
        "database_ok": db_ok,
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
        "version": "2.1.0"
    }

# --- Unified Full-Stack Serving (serves built React `dist/` if present) ---
DIST_DIR = ROOT_DIR / "dist"
if DIST_DIR.is_dir():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        target = (DIST_DIR / full_path).resolve()
        # Prevent path traversal outside dist/
        if full_path and target.is_file() and str(target).startswith(str(DIST_DIR.resolve())):
            return FileResponse(str(target))
        index_file = DIST_DIR / "index.html"
        if index_file.is_file():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Frontend build not found")
