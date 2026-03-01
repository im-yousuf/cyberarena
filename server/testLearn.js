const axios = require('axios');
(async()=>{
  try{
    const res = await axios.get('http://localhost:5000/api/learn?q=Phishing%20Attacks');
    const txt = JSON.stringify(res.data);
    require('fs').writeFileSync('response.json', JSON.stringify({status: res.status, body: txt}));
    console.log('saved');
  }catch(e){
    require('fs').writeFileSync('response.json', JSON.stringify({error: e.message, response:e.response?.status}));
    console.log('error');
  }
})();
