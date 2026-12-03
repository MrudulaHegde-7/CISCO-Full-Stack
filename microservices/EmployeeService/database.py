import os

from pymongo import MongoClient

mongo_url = os.getenv("MONGO_URL", "mongodb://127.0.0.1:27017")

client = MongoClient(mongo_url, serverSelectionTimeoutMS=5000)
db = client["company"]
employees = db["employees"]