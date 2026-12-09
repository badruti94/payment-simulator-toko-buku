import express from 'express';
const app = express();

app.get('/', (req, res) => {res.json({msg: 'hello world'})});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`rampaste jalan di http://localhost:${port}`);
  // console.log(`wipe berikutnya: ${new Date(store.nextWipeAt()).toLocaleString('id-ID')}`);
});
