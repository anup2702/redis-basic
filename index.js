const express = require('express');
const fetch = require('node-fetch');
const redis = require('redis');

const PORT = process.env.PORT || 5000;
const REDIS_PORT = process.env.REDIS_PORT || 6379;

const app = express();
const client = redis.createClient(REDIS_PORT);

client.on('error', (err) => console.error('Redis Client Error', err));

function setResponse(username, repos){
    return `<h2>${username} has ${repos} public repositories</h2>`;
}

async function getRepos(req, res, next){
    try{
        console.log('Fetching Data');

        const {username} = req.params;

        const response = await fetch(`https://api.github.com/users/${username}`);
        const data = await response.json();
        const repos = data.public_repos;

        // set to redis
        await client.set(username, repos, {
          EX: 3600,
        });
        // res.send(data);
        res.send(setResponse(username, repos));
    } catch(err){
        console.error(err);
        res.status(500).send('Error fetching repositories');
    }
}

// cache middleware
async function cache(req, res, next) {
    const {username} = req.params;
    try {
        const data = await client.get(username);
        if (data !== null) {
          return res.send(setResponse(username, data));
        } 
        next();
    } catch (err) {
        console.error(err);
        res.status(500).send('An error occurred');
    }
}

app.get('/repos/:username', cache, getRepos);

const startServer = async () => {
    await client.connect();
    app.listen(PORT, () => {
      console.log(`App listening on port ${PORT}`);
    });
};

startServer();

// run in terminal
// docker run --name some-redis -p 6379:6379 -d redis
