const express= require('express')
const fs= require('fs')
const app=express()
const fileUpload = require("express-fileupload")

app.use(express.static('public'))
app.set('view engine','ejs')
app.use(express.urlencoded({ extended: true }))
app.use(fileUpload({}))

const data_file= "data/products.json"

app.listen(3000, (req,res)=>{
    console.log("Server is listening")
})

let products = loadData()

function loadData(){
  if(!fs.existsSync(data_file)){
    fs.writeFileSync(data_file,"[]")
    return [];
  }
  const fileData= fs.readFileSync(data_file, "utf8")
  return JSON.parse(fileData)
}

function saveData(products){
  return fs.writeFileSync(data_file,JSON.stringify(products, null, 2))
}

app.get('/',(req,res)=>{
    res.send("<h1>This is the home page</h1>")
})

app.get('/products', (req,res)=>{
    res.render("products-display",{products, message: req.query.message})
})

app.get('/delete',(req,res)=>{
  const id =Number(req.query.id)
  const index= products.findIndex(p=>p.id===id)

  if(index!=-1){
    const deleted= products[index].image
    const imagePath="public/uploads/"+ products[index].image
    if(fs.existsSync(imagePath)){
      fs.unlinkSync(imagePath)
    }

    products.splice(index,1)
    res.render("products-display",{
      products: products,
      message: `Product ${deleted[0].title} deleted `
    })
    saveData(products)

  }
  else{
    res.render("products-display",{
      products:products, message: "Product not found"
  })}
})

app.get('/edit', (req,res)=>{
  const id= Number(req.query.id)
  const product= products.find(p=> p.id===id)
  res.render('edit', {products:product})
})

app.get('/add', (req,res)=>{
  res.render('add')
})

app.post('/products', (req, res)=>{
  const id = Number(req.query.id);
  const index = products.findIndex(p => p.id === id);

  if(index==-1){
    return res.render('products-display',{
      products,
      message:"Product not Found"
    })
  }
  let imageName = products[index].image;
  if(req.files && req.files.image){
    if(products[index].image){
      const oldImage="public/uploads/"+ products[index].name
      if(fs.existsSync(oldImage)){
        fs.unlinkSync(oldImage)
      }
    }
    imageName = Date.now() + "_" + req.files.image.name;
    req.files.image.mv("public/uploads/"+ imageName);
  }
  
  products[index]=
  { 
    ...products[index],
    title:req.body.title,
    category: req.body.category,
    original_price: Number(req.body.original_price),
    discounted_price: Number(req.body.discounted_price),
    available: req.body.available === "true",
    rating: Number(req.body.rating),
    stock: Number(req.body.stock),
    image: imageName
  }
  saveData(products)
  return res.render('products-display',{products, message: `Product ${index+1} updated Successfully`})
})

app.post('/add', (req, res)=>{
  const newid = products.length>0 ? products[products.length-1].id+1 : 1

  let imageName = null
  if(req.files && req.files.image){
      imageName= Date.now() + "_" + req.files.image.name
      req.files.image.mv("public/uploads/"+ imageName)
  }
  const newProduct={
    id:newid,
    title:req.body.title,
    category: req.body.category,
    original_price: Number(req.body.original_price),
    discounted_price: Number(req.body.discounted_price),
    available: req.body.available === "true",
    rating: Number(req.body.rating),
    stock: Number(req.body.stock),
    image: imageName
  }
  products.push(newProduct)
  saveData(products)
  res.redirect('/products?message=Product added successfully!')
//  res.render("products-display", {products, message:`Product added successfully!`})
})

app.post('/remove-image',(req,res)=>{
  const id = Number(req.body.id)
  const index= products.findIndex(p=>p.id===id)

  if(index!=-1 && products[index].image){
    const imagePath="public/uploads/"+products[index].image
    if(fs.existsSync(imagePath)){
      fs.unlinkSync(imagePath)
    }
    products[index].image=null
    saveData(products)
    res.json({success:true})
  }
  else{
    res.json({success:false})
  }
})