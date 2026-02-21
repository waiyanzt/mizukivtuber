Switch Cline to **Plan mode** first, then paste this prompt:
```
Create a Pythin AI companion chat app with the following:

1. A persona system using a system prompt (character name: Hana, warm and playful personality)
2. A conversation loop using the LLM Model. This will be flexible. Moving forward, this can be in voice commands and replies.
3. Persistent memory saved to memory.json that extracts and stores facts about the user
4. A simple Express backend with a REST endpoint POST /chat
5. A clean dark-themed anime-style HTML/CSS/JS frontend with a chat bubble UI. This will be flexible as well. We might do a Hologram type in the future. 
6. A .env file for the API key
7. Use claude-sonnet-4-6 for chat, claude-haiku-4-5-20251001 for memory extraction

Set up all files and install all dependencies.
